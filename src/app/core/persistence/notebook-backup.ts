import {MarkdownDocument} from '../models/markdown-document.model';
import {computeExpiresAt} from '../retention/retention-policy';
export const BACKUP_LIMIT=16*1024*1024;
const MAX_ROWS=5000;
const utf8=(s:string)=>new TextEncoder().encode(s).byteLength;
const object=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const keys=(v:Record<string,unknown>,expected:string[])=>Object.keys(v).every(k=>expected.includes(k));
const time=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
export function parseNotebookBackup(raw:string,now=Date.now()){
 if(utf8(raw)>BACKUP_LIMIT)throw Error('Copia demasiado grande (16 MB).');
 const e:unknown=JSON.parse(raw);
 if(!object(e)||!keys(e,['format','version','applicationId','dataSchema','exportedAt','documents'])||
 e['format']!=='markora-notebook'||e['version']!==1||e['applicationId']!=='dev.osmanjimenez.markora'||e['dataSchema']!==1||
 !time(e['exportedAt'])||!Array.isArray(e['documents'])||e['documents'].length>MAX_ROWS)throw Error('Formato de respaldo no válido.');
 const documents:MarkdownDocument[]=[]; const ids=new Set<string>();let expired=0;
 for(const x of e['documents']){
  if(!object(x)||!keys(x,['id','title','content','originalContent','createdAt','updatedAt','expiresAt'])||
  typeof x['id']!=='string'||!x['id']||x['id'].length>256||ids.has(x['id'])||
  typeof x['title']!=='string'||!x['title'].trim()||x['title'].length>4096||
  typeof x['content']!=='string'||(x['originalContent']!==undefined&&typeof x['originalContent']!=='string')||
  !time(x['createdAt'])||!time(x['updatedAt'])||!time(x['expiresAt'])||
  x['updatedAt']<x['createdAt']||x['createdAt']>now||x['expiresAt']!==computeExpiresAt(x['createdAt']))throw Error('Documento o retención inválidos en la copia.');
  ids.add(x['id']);
  if(x['expiresAt']<=now){expired++;continue;}
  documents.push({id:x['id'],title:x['title'],content:x['content'],...(typeof x['originalContent']==='string'?{originalContent:x['originalContent']}:{}),createdAt:x['createdAt'],updatedAt:x['updatedAt'],expiresAt:x['expiresAt']});
 }
 return {documents,expired};
}
export function createNotebookBackup(rows:MarkdownDocument[],now=Date.now()):string{
 const raw=JSON.stringify({format:'markora-notebook',version:1,applicationId:'dev.osmanjimenez.markora',dataSchema:1,exportedAt:now,documents:rows.filter(x=>x.expiresAt>now)});
 parseNotebookBackup(raw,now);
 return raw;
}
export function sameDocument(a:MarkdownDocument,b:MarkdownDocument):boolean{
 return a.id===b.id&&a.title===b.title&&a.content===b.content&&a.originalContent===b.originalContent&&a.createdAt===b.createdAt&&a.updatedAt===b.updatedAt&&a.expiresAt===b.expiresAt;
}
