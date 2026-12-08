// Run inside the retained n8n container. No credential values are selected.
const {DatabaseSync}=require('node:sqlite');
const db=new DatabaseSync('/home/node/.n8n/database.sqlite',{readOnly:true});
const mode=process.argv[2];
if(mode==='active')console.log(JSON.stringify(db.prepare("SELECT id,status,workflowId FROM execution_entity WHERE status IN ('new','running')").all()));
else if(mode==='waits')console.log(JSON.stringify(db.prepare("SELECT id,status,workflowId,waitTill FROM execution_entity WHERE status='waiting' ORDER BY id").all()));
else if(mode==='schema')console.log(JSON.stringify(db.prepare("SELECT name,sql FROM sqlite_master WHERE name IN ('execution_entity','execution_data','credentials_entity','workflow_entity')").all()));
else if(mode==='status')console.log(JSON.stringify({executions:db.prepare('SELECT id,status,workflowId,waitTill FROM execution_entity ORDER BY id DESC LIMIT 18').all(),workflows:db.prepare('SELECT id,name,active FROM workflow_entity').all(),credentials:db.prepare('SELECT id,name,type FROM credentials_entity').all()}));
else if(mode==='execution') {
 const id=Number(process.argv[3]);if(!Number.isInteger(id)||id<1)throw Error('Invalid execution');
 const row=db.prepare('SELECT e.id,e.status,e.workflowId,e.waitTill,d.data,d.workflowData FROM execution_entity e JOIN execution_data d ON d.executionId=e.id WHERE e.id=?').get(id);
 // Private local output only: includes signed owner form URL, never publish this file.
 console.log(JSON.stringify(row));
}else throw Error('Unsupported read-only operation');
db.close();
