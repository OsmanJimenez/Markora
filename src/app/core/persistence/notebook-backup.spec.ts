import {describe,it,expect} from 'vitest';
import {createNotebookBackup,parseNotebookBackup,sameDocument} from './notebook-backup';
import {computeExpiresAt} from '../retention/retention-policy';
const now=1700000000000;
const row={id:'a',title:'Nota',content:'nuevo',originalContent:'original',createdAt:now-1000,updatedAt:now,expiresAt:computeExpiresAt(now-1000)};
describe('notebook backup',()=>{
 it('preserves exactly ID, original, content and dates; no extension of retention',()=>{
  const raw=createNotebookBackup([row],now);const restored=parseNotebookBackup(raw,now).documents[0];
  expect(restored).toEqual(row);expect(sameDocument(restored,row)).toBe(true);
 });
 it('never restores expired document even if backup was valid earlier',()=>{
  expect(parseNotebookBackup(createNotebookBackup([row],now),row.expiresAt)).toEqual({documents:[],expired:1});
 });
 it('rejects duplicate identifiers, forged expiry and unknown fields',()=>{
  const raw=JSON.parse(createNotebookBackup([row],now));raw.documents.push(row);
  expect(()=>parseNotebookBackup(JSON.stringify(raw),now)).toThrow();
  raw.documents=[{...row,expiresAt:row.expiresAt+1}];expect(()=>parseNotebookBackup(JSON.stringify(raw),now)).toThrow();
  raw.documents=[{...row,unknown:true}];expect(()=>parseNotebookBackup(JSON.stringify(raw),now)).toThrow();
 });
});
