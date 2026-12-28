import {Injectable,effect,inject,signal} from '@angular/core';
import {Capacitor,registerPlugin} from '@capacitor/core';
import {WorkspaceStore} from './workspace.store';
import {DatabaseService,MARKORA_DB_VERSION,MARKORA_DB_NAME} from '../persistence/database.service';
import {computeExpiresAt} from '../retention/retention-policy';
interface Status {enabled:boolean;version?:string;revision:number;pending:boolean;quarantined?:boolean;scheduledRevision?:number;reason?:string}
interface Available {available:true;version:string;revision:number;bytes:number;token:string}
interface NativeOta {status():Promise<Status>;check():Promise<Available|{available:false;reason?:string}>;downloadAndSchedule(options:{revision:number;token:string}):Promise<{scheduled:boolean;revision:number}>;activate():Promise<{activated:boolean;revision:number}>;}
const ota=registerPlugin<NativeOta>('PhotoLayraOta');
const updater=registerPlugin<{notifyAppReady():Promise<unknown>;reload():Promise<void>;current():Promise<{bundle?:{version?:string;id?:string}}>}>('CapacitorUpdater');
@Injectable({providedIn:'root'})
export class MarkoraOtaService{
 private store=inject(WorkspaceStore);private db=inject(DatabaseService).db;
 readonly state=signal<Status|null>(null);readonly enabled=signal(false);readonly offer=signal<Available|null>(null);
 readonly busy=signal(false);readonly message=signal('');readonly webVersion=signal('Incluida en APK');
 private started=false;private readySent=false;private checkingHealth=false;
 constructor(){effect(()=>{if(this.enabled()&&!this.store.loading()&&!this.store.storageError())void this.health();});}
 start(){if(this.started)return;this.started=true;
  if(!Capacitor.isNativePlatform()||Capacitor.getPlatform()!=='android'||!Capacitor.isPluginAvailable('PhotoLayraOta')||!Capacitor.isPluginAvailable('CapacitorUpdater'))return;
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){void this.refresh();void this.health();}});void this.refresh();}
 async refresh(){try{const s=await ota.status();this.state.set(s);this.enabled.set(s.enabled===true);if(s.pending)this.offer.set(null);if(s.enabled){try{const c=await updater.current();this.webVersion.set(c.bundle?.id==='builtin'||!c.bundle?.version?'Incluida en APK':c.bundle.version);}catch{this.webVersion.set('No disponible');}}}catch{this.enabled.set(false);}}
 private healthy(){return !document.hidden&&!this.store.loading()&&!this.store.storageError()&&this.store.saveStatus()==='saved'&&!!document.querySelector('.mk-empty-stage,.mk-markdown-body,.cm-content');}
 private async health(){if(!this.enabled()||this.readySent||this.checkingHealth||document.hidden)return;this.checkingHealth=true;
  try{const end=performance.now()+24000;while(!this.healthy()&&performance.now()<end)await new Promise(r=>setTimeout(r,100));if(!this.healthy())return;
   await this.store.flushPendingSave();if(!this.store.canRestart())return;
   const ok=await this.db.transaction('r',this.db.documents,async()=>{
    if(this.db.name!==MARKORA_DB_NAME||this.db.verno!==MARKORA_DB_VERSION)return false;
    await this.db.documents.count();const row=await this.db.documents.orderBy('updatedAt').last();
    return !row||(typeof row.id==='string'&&typeof row.title==='string'&&typeof row.content==='string'&&row.expiresAt===computeExpiresAt(row.createdAt));});
   if(!ok||!this.healthy())return;
   await new Promise<void>(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r())));
   if(!this.healthy()||!this.store.canRestart())return;
   await updater.notifyAppReady();this.readySent=true;await this.refresh();
  }catch{/* An unhealthy bundle is not acknowledged. */}finally{this.checkingHealth=false;}}
 async check(){if(!this.enabled()||this.busy()||this.state()?.pending)return;this.busy.set(true);this.offer.set(null);this.message.set('');
  try{const r=await ota.check();if(r.available){this.offer.set(r);this.message.set('Actualización web firmada disponible.');}else this.message.set(r.reason==='OTA_CHECK_FAILED'?'No se pudo verificar una actualización.':'No hay actualización compatible más reciente.');}
  catch{this.message.set('No se pudo comprobar; puedes seguir trabajando sin conexión.');}finally{this.busy.set(false);}}
 async download(){const o=this.offer();if(!o||!this.enabled()||this.busy())return;this.busy.set(true);
  try{const r=await ota.downloadAndSchedule({revision:o.revision,token:o.token});if(!r.scheduled)throw Error();this.offer.set(null);this.message.set('Descarga verificada. Reinicia cuando hayas guardado.');await this.refresh();}
  catch{this.offer.set(null);this.message.set('No se pudo validar la descarga.');await this.refresh();}finally{this.busy.set(false);}}
 async activate(){if(!this.enabled()||this.busy()||!this.state()?.pending)return;this.busy.set(true);let requested=false;
  try{if(!await this.store.prepareOtaRestart()||!this.store.canRestart())throw Error('guardado pendiente');
   requested=true;const r=await ota.activate();if(!r.activated){requested=false;throw Error('no activada');}
   this.message.set('Reiniciando Markora…');await updater.reload();}
  catch{this.message.set(requested?'Reinicio no confirmado. Cierra de forma segura y vuelve a abrir.':'No se pudo reiniciar de forma segura. Guarda los cambios e inténtalo de nuevo.');await this.refresh();}
  finally{if(!requested)this.store.releaseRestartLock();this.busy.set(false);}
 }
}
