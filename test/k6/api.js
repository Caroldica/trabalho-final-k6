import http from 'k6/http';
import { check } from 'k6';
import { Trend, Rate, Counter } from 'k6/metrics';

const base = __ENV.BASE_URL || 'http://localhost:3000';
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base)) throw Error('Use a API local com porta');
export const limites = { checks: ['rate>=0.99'], dropped_iterations: ['count==0'] };
const metricas = {};
for (const nome of ['login','cadastro','perfil','produtos','busca']) {
  metricas[nome] = {
    tempo: new Trend(nome+'_ms', true),
    falha: new Rate(nome+'_5xx'),
    total: new Counter(nome+'_total')
  };
  limites[nome+'_ms'] = ['avg<=400'];
  limites[nome+'_5xx'] = ['rate<=0.01'];
}
const inesperadas = new Counter('respostas_nao_classificadas');
limites.respostas_nao_classificadas = ['count==0'];

export function chamar(nome, rota, corpo, token, esperado=200) {
  const headers = {'Content-Type':'application/json'};
  if (token) headers.Authorization = 'Bearer '+token;
  const r = http.request(corpo ? 'POST':'GET', base+rota,
    corpo ? JSON.stringify(corpo) : null, {headers, tags:{name:nome}});
  const servidor = r.status>=500 && r.status<600;
  const m = metricas[nome];
  m.total.add(1);
  inesperadas.add(!servidor && r.status!==esperado ? 1 : 0);
  if (servidor || r.status===esperado) {
    m.tempo.add(r.timings.duration);
    m.falha.add(servidor);
  }
  check(r,{[nome+' HTTP '+esperado]: x=>x.status===esperado});
  return r;
}
