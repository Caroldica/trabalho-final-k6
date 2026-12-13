import { sleep, check } from 'k6';
import exec from 'k6/execution';
import { SharedArray } from 'k6/data';
import { chamar, limites } from './api.js';

const termos = new SharedArray('buscas',()=>JSON.parse(open('./buscas.json')));
const taxa = Number(__ENV.TAXA || 75);
export const options = {
  thresholds: limites,
  scenarios: {
    clientes: {executor:'ramping-vus',exec:'cliente',startVUs:0,
      stages:[{duration:'5s',target:3},{duration:'10s',target:3},{duration:'5s',target:0}]},
    catalogo: {executor:'constant-arrival-rate',exec:'consultar',startTime:'25s',
      rate:taxa,timeUnit:'1s',duration:'30s',preAllocatedVUs:130,maxVUs:200}
  }
};

export function setup() {
  const r = chamar('login','/auth/login',{email:'admin@ecommerce.local',password:'123456'});
  if (r.status!==200 || !r.json('token')) throw Error('Confira o login na API local');
  return {token:r.json('token'), rodada:Date.now()+'-'+Math.random().toString(36).slice(2)};
}

export function cliente(dados) {
  const email = 'qa-'+dados.rodada+'-'+exec.scenario.iterationInTest+'@example.com';
  const r = chamar('cadastro','/auth/register',{name:'Cliente QA',email,password:'Teste123'},null,201);
  check(r,{'email confirmado': x=>x.status===201 && x.json('user.email')===email});
  sleep(1);
  chamar('perfil','/auth/me',null,dados.token);
  sleep(1);
}

export function consultar() {
  const i = exec.scenario.iterationInTest;
  if (i%2===0) chamar('produtos','/products?page=1&limit=10');
  else chamar('busca','/search/products?q='+encodeURIComponent(termos[Math.floor(i/2)%termos.length]));
}
