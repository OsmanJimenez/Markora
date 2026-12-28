import {Injectable,inject} from '@angular/core';
import {DatabaseService} from './database.service';
import {WorkspaceStore} from '../state/workspace.store';
import {createNotebookBackup,parseNotebookBackup,sameDocument} from './notebook-backup';
import {isAndroidApp,NativeDocument} from '../io/native-document.service';
@Injectable({providedIn:'root'})
export class NotebookBackupService{
 private db=inject(DatabaseService).db; private workspace=inject(WorkspaceStore);
 async exportNotebook():Promise<boolean>{
  if(!await this.workspace.prepareOtaRestart())throw Error('Guarda tus cambios pendientes antes de exportar.');
  try{
   const rows=await this.db.transaction('r',this.db.documents,()=>this.db.documents.toArray());
   const content=createNotebookBackup(rows);
   if(isAndroidApp())return (await NativeDocument.saveBackup({content})).saved;
   const uri=URL.createObjectURL(new Blob([content],{type:'application/json'}));
   try{const a=document.createElement('a');a.href=uri;a.download='markora-notebook.markora.json';a.click();return true;}
   finally{setTimeout(()=>URL.revokeObjectURL(uri),1000);}
  }finally{this.workspace.releaseRestartLock();}
 }
 async restore(raw:string):Promise<{imported:number;identical:number;expired:number}>{
  const input=parseNotebookBackup(raw);
  if(!await this.workspace.prepareOtaRestart())throw Error('Guarda tus cambios pendientes antes de restaurar.');
  try{
   const now=Date.now(); const current=input.documents.filter(x=>x.expiresAt>now);
   const counts=await this.db.transaction('rw',this.db.documents,async()=>{
    const add=[];let identical=0;
    for(const row of current){const existing=await this.db.documents.get(row.id);
     if(existing){if(!sameDocument(existing,row))throw Error('La copia contiene identificadores en conflicto. No se modificó ningún documento.');identical++;}
     else add.push(row);}
    await this.db.documents.bulkAdd(add);
    return {imported:add.length,identical,expired:input.expired+input.documents.length-current.length};
   });
   await this.workspace.refreshAfterBackupRestore();
   return counts;
  }finally{this.workspace.releaseRestartLock();}
 }
}
