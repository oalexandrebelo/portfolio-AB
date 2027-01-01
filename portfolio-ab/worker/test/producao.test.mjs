import assert from "node:assert/strict";
import { test } from "node:test";
import catalog from "../../catalogo.json" with {type:'json'};
import { track } from "../../servicos/contadores.mjs";
const keys=new Set(catalog.map(p=>p.id));
function request(body,custom={}) {
  return new Request("https://alexandrebelo.com.br/api/metricas",{method:"POST",headers:{
    "content-type":"application/json",origin:"https://alexandrebelo.com.br",...custom
  },body:JSON.stringify(body)});
}
test("O coletor rejeita entradas inesperadas antes de abrir o banco",async()=>{
  let opened=0;
  const open=()=>{opened++;throw Error('Não deveria abrir')};
  const click={event:'project_open',key:'lici'};
  for(const [body,headers,status] of [
    [click,{dnt:"1"},204],[click,{"sec-gpc":"1"},204],
    [click,{origin:"https://outro.example"},403],
    [click,{"content-type":"text/plain"},415],
    [{...click,texto:"mensagem"},undefined,400],
    [{...click,key:"desconhecido"},undefined,400],
    [{event:"section_view",key:"abc".repeat(100)},undefined,413]
  ]) assert.equal((await track(request(body,headers),keys,open)).status,status);
  assert.equal(opened,0);
});
test("Para os quinze projetos, o coletor aceita a chave exata do catálogo",async()=>{
  const observed=[];
  for (const key of keys) {
    const r=await track(request({event:'project_open',key}),keys,()=>({
      async increment(event,id){observed.push([event,id])}
    }));
    assert.equal(r.status,204);
  }
  assert.deepEqual(observed,[...keys].map(k=>['project_open',k]));
});
