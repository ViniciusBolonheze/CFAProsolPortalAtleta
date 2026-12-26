const SUPABASE_URL = 'https://jrudgjopfxfyyhnvgidz.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_VScGEvhYLgQSDGll2IQIsw_bsTQXRCO';
const SENHA_RECUPERACAO_PADRAO = 'CFAPROSOL';
const SENHAS_COORDENACAO_PADRAO = ['cfaprosol2023','blucxj123'];
const PORTAL_LOGIN_PERSIST_KEY = 'portal_atleta_login_salvo_v1';

const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const AE = criarRegistroAtletasExtras(sb);
let atletasBanco = [];
let atletaLogado = null;
let documentosPortalAtleta = { trabalho: null, planejamento: null };
let goleiroInfoPortalAtleta = null;
let goleiroJogosPortalAtleta = [];

function msgLogin(texto){document.getElementById('login-msg').textContent=texto||'';}
function norm(v){return String(v??'').trim().replace(/\s+/g,' ')}
function valorFlex(row, termos){const k=Object.keys(row||{}).find(c=>termos.some(t=>String(c).toLowerCase().includes(String(t).toLowerCase())));return k?row[k]:'';}
function convertExcelDate(value){if(!value)return'';if(typeof value==='string'&&(value.includes('/')||value.includes('-')))return value;let num=Number(value);if(!isNaN(num)&&num>1000&&num<60000){let d=new Date(Math.floor(num-25569)*86400*1000);return `${String(d.getUTCDate()).padStart(2,'0')}/${String(d.getUTCMonth()+1).padStart(2,'0')}/${d.getUTCFullYear()}`;}return String(value);}
function anoAtleta(row){return norm(row['Ano']||valorFlex(row,['ano']));}
function nomeCompleto(row){return norm(row['NOME COMPLETO']||valorFlex(row,['nome completo'])||valorFlex(row,['nome']));}
function apelido(row){return norm(row['APELIDO']||valorFlex(row,['apelido']))||nomeCompleto(row);}
function nascimento(row){return norm(convertExcelDate(row['Data de nascimento']||valorFlex(row,['nascimento'])));}
function foto(row){return norm(row['Foto']||valorFlex(row,['foto']))||'logo.png';}
function posicao(row){return norm(row['Posição 1']||valorFlex(row,['posição 1','posicao 1','posição','posicao']))||'-';}
function cidade(row){return norm(row['CIDADE']||valorFlex(row,['cidade']))||'-';}
function chaveAtleta(row){return nomeCompleto(row)+'||'+nascimento(row);}
function escapeHTML(v){return String(v??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[s]));}
function num(v){if(v===undefined||v===null||v==='')return NaN;const n=parseFloat(String(v).replace('%','').replace(',','.'));return isNaN(n)?NaN:n;}
function formatGordura(v){const n=num(v);if(isNaN(n))return v||'';const x=n>0&&n<=1?n*100:n;return x.toFixed(2).replace('.',',')+'%';}
function valorAvaliacao(row,base,n){const nomes=[base+n,base+'_'+n];const k=Object.keys(row||{}).find(c=>nomes.some(nn=>c.toLowerCase()===nn.toLowerCase()));return k?row[k]:'';}
function melhorSalto(row,n){const salvo=valorAvaliacao(row,'MelhorSalto',n);if(norm(salvo))return salvo;const vals=['Salto1_','Salto2_','Salto3_'].map(b=>num(valorAvaliacao(row,b,n))).filter(x=>!isNaN(x));return vals.length?String(Math.max(...vals)).replace('.',','):'';}
function agilidade(row,n){const salvo=valorAvaliacao(row,'Agilidade',n);if(norm(salvo))return salvo;const vals=['Volta1_','Volta2_'].map(b=>num(valorAvaliacao(row,b,n))).filter(x=>!isNaN(x));return vals.length?String(Math.min(...vals)).replace('.',','):'';}
function distancia(row,n){return valorAvaliacao(row,'distancia',n)||'';}
function mediaCampo(row,prefixo,n){const vals=[];for(let i=1;i<=7;i++){const v=num(valorAvaliacao(row,prefixo+i+'_',n)||valorAvaliacao(row,prefixo+i,n));if(!isNaN(v))vals.push(v)}return vals.length?(vals.reduce((a,b)=>a+b,0)/vals.length).toFixed(2).replace('.',','):'';}
function linhaAvaliacao(row,n){return {eval:n,data:convertExcelDate(valorAvaliacao(row,'Data',n))||`Aval. ${n}`,peso:valorAvaliacao(row,'peso',n),altura:valorAvaliacao(row,'Altura',n),predita:valorAvaliacao(row,'alturapredita',n),gordura:formatGordura(valorAvaliacao(row,'PercentualGordura',n)),distancia:distancia(row,n),salto:melhorSalto(row,n),aceleracao:valorAvaliacao(row,'Aceleraçãofinal',n)||mediaCampo(row,'aceleração',n),velocidade:valorAvaliacao(row,'Velocidadefinal',n)||mediaCampo(row,'velocidade',n),agilidade:agilidade(row,n)}}
function avaliacoesAtleta(row){const out=[];for(let i=1;i<=20;i++){const l=linhaAvaliacao(row,i);const tem=['peso','altura','predita','gordura','distancia','salto','aceleracao','velocidade','agilidade'].some(k=>norm(l[k]));if(tem)out.push(l)}return out;}
function delta(avals,key,menorMelhor=false,unit=''){if(avals.length<2)return'';const a=num(avals[avals.length-1][key]),b=num(avals[avals.length-2][key]);if(isNaN(a)||isNaN(b))return'';const d=a-b;if(Math.abs(d)<.001)return'<em class="delta neutro">0</em>';const bom=menorMelhor?d<0:d>0;return `<em class="delta ${bom?'bom':'ruim'}">${d>0?'+':''}${d.toFixed(2).replace('.',',')}${unit}</em>`}

function mediaCategoria(ano,evalNum,key,row){const effective=row?AE.ano(aePortalRow(row),'fisico'):String(ano);const vals=atletasBanco.filter(r=>AE.estado.ready&&AE.ano(aePortalRow(r),'fisico')===effective).map(r=>num(linhaAvaliacao(r,evalNum)[key])).filter(v=>!isNaN(v));return vals.length?vals.reduce((a,b)=>a+b,0)/vals.length:NaN;}
function classePorMedia(valor, media, tolerancia, menorMelhor=false){
  const v = num(valor);
  if(isNaN(v) || isNaN(media)) return '';
  if(v < media - tolerancia) return menorMelhor ? 'desempenho-verde' : 'desempenho-vermelho';
  if(v > media + tolerancia) return menorMelhor ? 'desempenho-vermelho' : 'desempenho-verde';
  return 'desempenho-amarelo';
}
function classeGordura(valor){
  const v=num(valor);
  if(isNaN(v)) return '';
  if(v<9) return 'desempenho-azul';
  if(v>=9 && v<=9.09) return 'desempenho-amarelo';
  if(v>=9.10 && v<=10.99) return 'desempenho-verde';
  if(v>=11 && v<12) return 'desempenho-amarelo';
  if(v>=12) return 'desempenho-vermelho';
  return '';
}
function classeDesempenho(row, aval, key){
  if(!aval || !key) return '';
  if(key==='gordura') return classeGordura(aval[key]);
  const ano=anoAtleta(row);
  const media=mediaCategoria(ano, aval.eval, key,row);
  if(key==='distancia') return classePorMedia(aval[key], media, 100, false);
  if(key==='salto') return classePorMedia(aval[key], media, .10, false);
  if(['aceleracao','velocidade','agilidade'].includes(key)) return classePorMedia(aval[key], media, .10, true);
  return '';
}

function togglePortalFullScreen(){
  if(!document.fullscreenElement){
    const el=document.documentElement;
    const pedido=el.requestFullscreen({navigationUI:'hide'});
    if(pedido&&pedido.catch) pedido.catch(()=>el.requestFullscreen?.().catch(()=>{}));
  }else{
    document.exitFullscreen?.();
  }
}
function resetarOlhoSenhaPortal(){
  const input=document.getElementById('login-senha');
  const btn=document.getElementById('login-senha-olho');
  if(input) input.type='password';
  if(btn){
    btn.classList.remove('visivel');
    btn.setAttribute('aria-label','Mostrar senha');
    btn.title='Mostrar senha';
  }
}
function toggleVisibilidadeSenhaPortal(){
  const input=document.getElementById('login-senha');
  const btn=document.getElementById('login-senha-olho');
  if(!input)return;
  const mostrar=input.type==='password';
  input.type=mostrar?'text':'password';
  if(btn){
    btn.classList.toggle('visivel',mostrar);
    btn.setAttribute('aria-label',mostrar?'Ocultar senha':'Mostrar senha');
    btn.title=mostrar?'Ocultar senha':'Mostrar senha';
  }
}
function iniciarEnterLoginPortal(){
  ['login-ano','login-atleta','login-senha'].forEach(id=>{
    const el=document.getElementById(id);
    if(!el)return;
    el.addEventListener('keydown',e=>{
      if(e.key==='Enter'){ e.preventDefault(); entrarPortalAtleta(); }
    });
  });
}
function portalManterConectadoMarcado(){return !!document.getElementById('login-manter-conectado')?.checked;}
function portalSalvarLoginLocal(row, senha){
  if(!row||!senha)return;
  try{
    localStorage.setItem(PORTAL_LOGIN_PERSIST_KEY, JSON.stringify({
      nomeCompleto:nomeCompleto(row),
      nascimento:nascimento(row),
      ano:anoAtleta(row),
      senha,
      salvo_em:new Date().toISOString()
    }));
  }catch(e){console.warn('Não foi possível salvar login neste aparelho:',e);}
}
function portalLimparLoginLocal(){try{localStorage.removeItem(PORTAL_LOGIN_PERSIST_KEY);}catch(e){}}
function portalLoginLocalSalvo(){try{return JSON.parse(localStorage.getItem(PORTAL_LOGIN_PERSIST_KEY)||'null');}catch(e){return null;}}
function portalSelecionarAtletaNoLogin(row){
  if(!row)return;
  const ano=anoAtleta(row);
  const anoSelect=document.getElementById('login-ano');
  if(anoSelect){anoSelect.value=ano;preencherAtletas();}
  const atletaSelect=document.getElementById('login-atleta');
  if(atletaSelect)atletaSelect.value=chaveAtleta(row);
}
async function tentarLoginLocalSalvo(){
  const salvo=portalLoginLocalSalvo();
  if(!salvo||!salvo.nomeCompleto||!salvo.nascimento||!salvo.senha)return false;
  const row=atletasBanco.find(r=>nomeCompleto(r)===salvo.nomeCompleto&&nascimento(r)===salvo.nascimento);
  if(!row){portalLimparLoginLocal();return false;}
  portalSelecionarAtletaNoLogin(row);
  const chk=document.getElementById('login-manter-conectado');if(chk)chk.checked=true;
  msgLogin('Entrando automaticamente...');
  try{
    const {data,error}=await sb.from('portal_atletas_acesso').select('*').eq('nome_completo',salvo.nomeCompleto).eq('nascimento',salvo.nascimento).maybeSingle();
    if(error||!data||data.ativo===false||data.senha!==salvo.senha){portalLimparLoginLocal();msgLogin('');return false;}
    atletaLogado={nomeCompleto:salvo.nomeCompleto,nascimento:salvo.nascimento,row,coordenacao:false};
    mostrarFicha(row);
    return true;
  }catch(e){console.warn('Erro ao restaurar login salvo:',e);msgLogin('');return false;}
}
async function carregarAtletas(){try{await AE.load();}catch(e){aePortalStatus(AE.estado.error);} msgLogin('Carregando atletas...');const {data,error}=await sb.from('sistema_config').select('dados').eq('chave','principal').single();if(error||!data){msgLogin('Erro ao carregar banco de atletas.');return}atletasBanco=(data.dados||[]).filter(r=>nomeCompleto(r)&&nascimento(r)).sort((a,b)=>anoAtleta(a).localeCompare(anoAtleta(b))||apelido(a).localeCompare(apelido(b),'pt-BR'));preencherAnos();preencherAtletas();msgLogin('');}
function preencherAnos(){const anos=[...new Set(atletasBanco.map(anoAtleta).filter(Boolean))].sort();document.getElementById('login-ano').innerHTML='<option value="">Todos os anos</option>'+anos.map(a=>`<option>${a}</option>`).join('');document.getElementById('login-ano').onchange=preencherAtletas;}
function preencherAtletas(){const ano=document.getElementById('login-ano').value;const lista=atletasBanco.filter(r=>!ano||anoAtleta(r)===ano);document.getElementById('login-atleta').innerHTML=lista.map(r=>`<option value="${escapeHTML(chaveAtleta(r))}">${escapeHTML(apelido(r))} - ${escapeHTML(anoAtleta(r))}</option>`).join('');}
async function entrarPortalAtleta(){
  const chave=document.getElementById('login-atleta').value;
  const senha=document.getElementById('login-senha').value.trim();
  if(!chave)return msgLogin('Selecione o atleta.');
  if(!senha)return msgLogin('Digite a senha.');
  const row=atletasBanco.find(r=>chaveAtleta(r)===chave);
  if(!row)return msgLogin('Atleta não encontrado.');
  const nome=nomeCompleto(row), nasc=nascimento(row);
  let senhaParaSalvar=senha;

  // Senha da coordenação: entra em qualquer atleta sem criar/alterar cadastro e não fica salva no aparelho.
  if(SENHAS_COORDENACAO_PADRAO.includes(senha)){
    portalLimparLoginLocal();
    atletaLogado={nomeCompleto:nome,nascimento:nasc,row,coordenacao:true};
    mostrarFicha(row);
    return;
  }

  let {data,error}=await sb.from('portal_atletas_acesso').select('*').eq('nome_completo',nome).eq('nascimento',nasc).maybeSingle();
  if(error){msgLogin('Erro ao validar acesso.');return}

  if(!data||data.primeiro_acesso||!data.senha){
    if(senha===SENHA_RECUPERACAO_PADRAO){msgLogin('Use uma senha pessoal diferente da senha de recuperação.');return;}
    if(senha.length<4)return msgLogin('No primeiro acesso, crie uma senha com pelo menos 4 caracteres.');
    const payload={nome_completo:nome,nascimento:nasc,senha,senha_recuperacao:SENHA_RECUPERACAO_PADRAO,primeiro_acesso:false,ativo:true,atualizado_em:new Date().toISOString()};
    const res=await sb.from('portal_atletas_acesso').upsert(payload,{onConflict:'nome_completo,nascimento'});
    if(res.error){msgLogin('Erro ao criar senha.');return}
    data=payload;
  }else if(data.senha!==senha){
    if(senha===SENHA_RECUPERACAO_PADRAO){
      const nova=prompt('Senha de recuperação aceita. Digite uma nova senha:');
      if(!nova||nova.length<4){msgLogin('Nova senha inválida.');return}
      await sb.from('portal_atletas_acesso').update({senha:nova,primeiro_acesso:false,atualizado_em:new Date().toISOString()}).eq('nome_completo',nome).eq('nascimento',nasc);
      senhaParaSalvar=nova;
    }else{msgLogin('Senha incorreta.');return}
  }

  const chk=document.getElementById('login-manter-conectado'); if(chk) chk.checked=true;
  portalSalvarLoginLocal(row, senhaParaSalvar);
  atletaLogado={nomeCompleto:nome,nascimento:nasc,row,coordenacao:false};
  mostrarFicha(row);
}
function card(label,key,avals,unit='',menor=false,row=null,extraClass=''){const ult=avals[avals.length-1]||{};const classe=row?classeDesempenho(row,ult,key):'';return `<div class="res-card ${extraClass} ${classe}"><span>${label}</span><strong>${escapeHTML(ult[key]||'-')}${ult[key]?unit:''}</strong>${delta(avals,key,menor,unit)}</div>`}
function portalAnoNascimento(){
  const row=atletaLogado&&atletaLogado.row;
  const n=parseInt(String(anoAtleta(row)||'').replace(/\D/g,''),10);
  return n||0;
}
// Temporada 2027: a categoria lógica e a chave armazenada são coisas diferentes.
function portalCategoriaAno2027(ano){const s=String(ano??'').trim();if(!/^\d{4}$/.test(s))return '';const n=Number(s);if(n===2012||n===2013)return 'sub15';if(n===2014)return 'sub13';if(n>=2015)return 'sub12';return '';}
function portalChaveBanco2027(cat){return ({sub12:'sub12',sub13:'sub13',sub15:'sub16'})[cat]||'';}
function portalHorarios2027(cat){return ({sub15:{psr:['06:00','14:00'],pse:['14:01','23:00']},sub13:{psr:['06:00','15:00'],pse:['15:01','23:00']},sub12:{psr:['06:00','16:00'],pse:['16:01','23:00']}})[cat]||null;}
function portalHorarioTexto(tipo){const h=portalHorarios2027(AE.categoria(aePortalId(),tipo));return h&&h[tipo]?h[tipo].join(' às '):'horário indisponível';}
function portalTextoHorario(){
 if(atletaLogado?.coordenacao)return 'Coordenação: todos os questionários liberados';
 if(portalTreinoCache.loaded&&portalTreinoCache.ok&&!portalTreinoCache.psr&&!portalTreinoCache.pse&&!portalTreinoCache.game?.jogo_liberado)return 'PSR/PSE não liberados nesta data.';
 const psrNormal=portalHorarioTexto('psr'),pseNormal=portalHorarioTexto('pse');
 const jogo=portalTreinoCache.game||portalJogoStatusPadrao();
 if(jogo.jogo_liberado&&!jogo.erro){
  const pre=portalFormatarHoraJogo(jogo.pre_jogo_abre)+' às '+portalFormatarHoraJogo(jogo.pre_jogo_fecha),pos=portalFormatarHoraJogo(jogo.pos_jogo_abre)+' às '+portalFormatarHoraJogo(jogo.pos_jogo_fecha);
  if(!jogo.convocacao_importada)return `Dia de Jogo — PSR ${psrNormal}; PSE aguardando convocação.`;
  if(jogo.convocado)return `Convocado — PSR/Pré ${pre}; PSE/Pós ${pos}.`;
  return `Não convocado — PSR ${psrNormal}; PSE ${jogo.treino_nao_convocados?pseNormal:'não liberado (sem treino)'}; Pré/Pós indisponíveis.`;
 }
 return 'PSR - '+psrNormal+'  PSE: '+pseNormal;
}

let portalTreinoCache={iso:'',ok:true,loaded:false};
let portalJogoCache={key:'',loadedAt:0,config:null,promise:null};
function portalHojeISO(){const d=new Date();return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
function portalCatsDoAno(ano){const cat=portalCategoriaAno2027(ano);return cat?[cat]:[];}
function portalPadraoTreino(cat,d){if(!portalChaveBanco2027(cat)||!(d instanceof Date)||isNaN(d))return false;const iso=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;return iso.startsWith('2027-')&&iso>='2027-01-18'&&d.getDay()>=1&&d.getDay()<=5;}
function portalJogoStatusPadrao(erro=false){return {jogo_liberado:false,pre_jogo_abre:null,pre_jogo_fecha:null,pos_jogo_abre:null,pos_jogo_fecha:null,convocacao_importada:false,treino_nao_convocados:false,convocado:false,jogo_categoria:null,aguardando_convocacao:false,erro};}
async function portalCarregarJogoHoje(iso,cat,keyAtleta,catOrigem=cat){
 if(!atletaLogado||!cat)return portalJogoStatusPadrao();
 const key=[keyAtleta||AE.key(aePortalId()),iso,cat,catOrigem||cat].join('|');
 if(portalJogoCache.key===key&&portalJogoCache.config&&Date.now()-portalJogoCache.loadedAt<60000)return portalJogoCache.config;
 if(portalJogoCache.key===key&&portalJogoCache.promise)return portalJogoCache.promise;
 const promise=(async()=>{
  try{
   let {data,error}=await sb.rpc('portal_jogo_status_atleta',{p_data:iso,p_categoria_representada:portalChaveBanco2027(cat),p_categoria_origem:portalChaveBanco2027(catOrigem)||cat,p_nome_completo:atletaLogado.nomeCompleto,p_nascimento:atletaLogado.nascimento});
   if(error)throw error;
   if(typeof data==='string')data=JSON.parse(data);
   if(!data||typeof data!=='object')return portalJogoStatusPadrao(true);
   return {
    jogo_liberado:data.jogo_liberado===true,
    pre_jogo_abre:data.pre_jogo_abre||null,
    pre_jogo_fecha:data.pre_jogo_fecha||null,
    pos_jogo_abre:data.pos_jogo_abre||null,
    pos_jogo_fecha:data.pos_jogo_fecha||null,
    convocacao_importada:data.convocacao_importada===true,
    treino_nao_convocados:data.treino_nao_convocados===true,
    convocado:data.convocado===true,
    jogo_categoria:data.jogo_categoria||null,
    aguardando_convocacao:data.aguardando_convocacao===true,
    erro:false
   };
  }catch(e){
   console.warn('Configuração de jogo não carregada; mantendo PSR e bloqueando PSE/Pré/Pós por segurança:',e?.message||e);
   return portalJogoStatusPadrao(true);
  }
 })();
 portalJogoCache={key,loadedAt:0,config:null,promise};
 const config=await promise;
 if(portalJogoCache.key===key&&portalJogoCache.promise===promise)portalJogoCache={key,loadedAt:Date.now(),config,promise:null};
 return config;
}
async function portalCarregarTreinoHoje(){
 if(atletaLogado?.coordenacao){portalTreinoCache={iso:portalHojeISO(),ok:true,psr:true,pse:true,loaded:true,loadedAt:Date.now(),game:null};portalCalendarioStatus('');return;}
 const key=AE.key(aePortalId()),iso=portalHojeISO();if(!atletaLogado||!key){portalTreinoCache={loaded:false,ok:false};return;}
 const context=key+'|'+iso+'|'+portalCalendarioVersao;if(portalCalendarioPendente?.context===context)return portalCalendarioPendente.promise;
 const request={context,promise:null};
 portalTreinoCache={iso,key,psr:false,pse:false,loaded:false,ok:false,game:null};
 request.promise=(async()=>{
  try{
   await AE.load(true);
   if(portalCalendarioPendente!==request||!atletaLogado||AE.key(aePortalId())!==key||portalHojeISO()!==iso)return;
   const cat=AE.categoria(aePortalId(),'calendario');if(!cat)throw new Error('Categoria de calendário não identificada.');
   const catOrigem=AE.origem(aePortalId())||cat;
   // Não interpretar exceções ou jogos antigos de outras temporadas como 2027.
   if(!/^2027-\d{2}-\d{2}$/.test(iso)){portalTreinoCache={iso,key,cat,psr:false,pse:false,loaded:true,loadedAt:Date.now(),ok:true,game:portalJogoStatusPadrao()};portalCalendarioStatus('');return;}
   const [calendario,game]=await Promise.all([
    sb.from('dias_treino_excecao').select('categoria,psr_liberado,pse_liberado').eq('data',iso),
    portalCarregarJogoHoje(iso,cat,key,catOrigem)
   ]);
   const {data,error}=calendario;if(error)throw error;
   if(portalCalendarioPendente!==request||!atletaLogado||AE.key(aePortalId())!==key||portalHojeISO()!==iso||AE.categoria(aePortalId(),'calendario')!==cat||(AE.origem(aePortalId())||cat)!==catOrigem)return;
   const ex=(data||[]).find(e=>e.categoria===portalChaveBanco2027(cat));
   if(ex&&(typeof ex.psr_liberado!=='boolean'||typeof ex.pse_liberado!=='boolean'))throw new Error('SQL do calendário separado não instalado.');
   const pad=portalPadraoTreino(cat,new Date());
   portalTreinoCache={iso,key,cat,psr:ex?ex.psr_liberado:pad,pse:ex?ex.pse_liberado:pad,loaded:true,ok:true,loadedAt:Date.now(),game};portalCalendarioStatus('');
  }catch(e){
   if(portalCalendarioPendente===request&&atletaLogado&&AE.key(aePortalId())===key&&portalHojeISO()===iso){portalTreinoCache={iso,key,psr:false,pse:false,loaded:false,ok:false,game:null};portalCalendarioStatus('Não foi possível consultar a liberação de PSR/PSE. Verifique a conexão e a atualização do calendário.');}
   console.warn('Calendário PSR/PSE:',e);
  }finally{if(portalCalendarioPendente===request)portalCalendarioPendente=null;}
 })();portalCalendarioPendente=request;return request.promise;
}
function portalHorarioNormalDentro(tipo){
 if(!['psr','pse'].includes(tipo)||!AE.estado.ready)return false;
 const horarios=portalHorarios2027(AE.categoria(aePortalId(),tipo)),h=horarios&&horarios[tipo];if(!h)return false;
 const agora=new Date(),minutos=agora.getHours()*60+agora.getMinutes(),inicio=portalMinutosDeHora(h[0]),fim=portalMinutosDeHora(h[1]);
 return inicio!==null&&fim!==null&&minutos>=inicio&&minutos<fim;
}
function portalMinutosDeHora(v){const p=String(v||'').split(':');if(p.length<2)return null;const h=Number(p[0]),m=Number(p[1]);return Number.isInteger(h)&&Number.isInteger(m)&&h>=0&&h<=23&&m>=0&&m<=59?h*60+m:null;}
function portalDentroJanelaJogo(inicio,fim){
 const a=portalMinutosDeHora(inicio),f=portalMinutosDeHora(fim),agora=new Date(),minutos=agora.getHours()*60+agora.getMinutes();
  return a!==null&&f!==null&&minutos>=a&&minutos<f;
}
function portalDentroHorario(tipo){
 if(!['psr','pse','pre_jogo','pos_jogo'].includes(tipo))return false;
 if(atletaLogado?.coordenacao)return true;
 if(!atletaLogado||!AE.estado.ready||!portalTreinoCache.loaded||!portalTreinoCache.ok||portalTreinoCache.iso!==portalHojeISO()||portalTreinoCache.key!==AE.key(aePortalId())||portalTreinoCache.cat!==AE.categoria(aePortalId(),'calendario')||Date.now()-(portalTreinoCache.loadedAt||0)>60000)return false;
 const jogo=portalTreinoCache.game||portalJogoStatusPadrao();
 if(tipo==='pre_jogo'||tipo==='pos_jogo'){
  if(jogo.erro||!jogo.jogo_liberado||!jogo.convocacao_importada||!jogo.convocado)return false;
  return tipo==='pre_jogo'?portalDentroJanelaJogo(jogo.pre_jogo_abre,jogo.pre_jogo_fecha):portalDentroJanelaJogo(jogo.pos_jogo_abre,jogo.pos_jogo_fecha);
 }
 if(jogo.erro&&tipo==='pse')return false;
 if(jogo.jogo_liberado){
  // Só os convocados usam as janelas personalizadas de jogo. Não convocados
  // mantêm os horários habituais; Jogo continua soberano sobre as antigas exceções.
  if(tipo==='psr'){
   if(!jogo.convocacao_importada||!jogo.convocado)return portalHorarioNormalDentro('psr');
   return portalDentroJanelaJogo(jogo.pre_jogo_abre,jogo.pre_jogo_fecha);
  }
  if(tipo==='pse'){
   if(!jogo.convocacao_importada)return false;
   if(jogo.convocado)return portalDentroJanelaJogo(jogo.pos_jogo_abre,jogo.pos_jogo_fecha);
   if(!jogo.treino_nao_convocados)return false;
   return portalHorarioNormalDentro('pse');
  }
 }
 if(!portalTreinoCache[tipo])return false;
 return portalHorarioNormalDentro(tipo);
}
function respostaQuestionarioPreenchidaPortal(tipo,resposta){
  const obj=resposta&&resposta[tipo];
  if(!obj||typeof obj!=='object')return false;
  if(tipo==='pre_jogo'){
    return [obj.confianca,obj.nervosismo].every(v=>Number.isInteger(Number(v))&&Number(v)>=1&&Number(v)<=5);
  }
  if(tipo==='pos_jogo'){
    if(obj.status==='nao_entrou')return true;
    return obj.status==='jogou'&&Number.isInteger(Number(obj.valor))&&Number(obj.valor)>=1&&Number(obj.valor)<=5;
  }
  if(obj.preenchido_em)return true;
  if(tipo==='psr'){
    return ['sono','fadiga','dor_muscular','estresse_mental','motivacao'].every(k=>obj[k]!==undefined&&obj[k]!==null&&obj[k]!=='');
  }
  return obj.valor!==undefined&&obj.valor!==null&&obj.valor!=='';
}
function aplicarEstadoQuestionarioPortal(botao,enviado,tituloNovo,tituloEnviado){
  if(!botao)return;
  botao.classList.remove('questionario-pendente','questionario-enviado');
  botao.classList.add(enviado?'questionario-enviado':'questionario-pendente');
  botao.title=enviado?tituloEnviado:tituloNovo;
}
async function atualizarBotoesQuestionariosPortal(){
  const panel=document.getElementById('portal-action-panel');
  const psrBtn=document.getElementById('portal-btn-psr');
  const pseBtn=document.getElementById('portal-btn-pse');
  const preBtn=document.getElementById('portal-btn-pre-jogo');
  const posBtn=document.getElementById('portal-btn-pos-jogo');
  const info=document.getElementById('portal-horario-info');
  if(!panel)return;
  if(!atletaLogado){
    panel.style.display='none';
    if(info)info.style.display='none';
    aplicarEstadoQuestionarioPortal(psrBtn,false,'Percepção Subjetiva de Recuperação','PSR já enviado hoje');
    aplicarEstadoQuestionarioPortal(pseBtn,false,'Percepção Subjetiva de Esforço','PSE já enviado hoje');
    aplicarEstadoQuestionarioPortal(preBtn,false,'Pré-Jogo','Pré-Jogo já enviado hoje');
    aplicarEstadoQuestionarioPortal(posBtn,false,'Pós-Jogo','Pós-Jogo já enviado hoje');
    return;
  }
  await portalCarregarTreinoHoje();
  const podePSR=portalDentroHorario('psr');
  const podePSE=portalDentroHorario('pse');
  const podePre=portalDentroHorario('pre_jogo');
  const podePos=portalDentroHorario('pos_jogo');
  if(psrBtn)psrBtn.style.display=podePSR?'inline-flex':'none';
  if(pseBtn)pseBtn.style.display=podePSE?'inline-flex':'none';
  if(preBtn)preBtn.style.display=podePre?'inline-flex':'none';
  if(posBtn)posBtn.style.display=podePos?'inline-flex':'none';
  panel.style.display=(podePSR||podePSE||podePre||podePos)?'flex':'none';
  if(info){
    info.style.display='inline-flex';
    info.textContent=portalTextoHorario();
  }
  let respostaHoje=null;
  try{respostaHoje=await buscarRespostaDiariaPortal(dataHojePortalISO());}catch(e){console.warn('Não foi possível verificar questionários enviados:',e);}
  const enviadoPSR=respostaQuestionarioPreenchidaPortal('psr',respostaHoje);
  const enviadoPSE=respostaQuestionarioPreenchidaPortal('pse',respostaHoje);
  const enviadoPre=respostaQuestionarioPreenchidaPortal('pre_jogo',respostaHoje);
  const enviadoPos=respostaQuestionarioPreenchidaPortal('pos_jogo',respostaHoje);
  aplicarEstadoQuestionarioPortal(psrBtn,enviadoPSR,'Preencher PSR','PSR já enviado hoje');
  aplicarEstadoQuestionarioPortal(pseBtn,enviadoPSE,'Preencher PSE','PSE já enviado hoje');
  aplicarEstadoQuestionarioPortal(preBtn,enviadoPre,'Preencher Pré-Jogo','Pré-Jogo já enviado hoje');
  aplicarEstadoQuestionarioPortal(posBtn,enviadoPos,'Preencher Pós-Jogo','Pós-Jogo já enviado hoje');
  window._portalPsrEnviado=enviadoPSR;
  window._portalPseEnviado=enviadoPSE;
  window._portalPreJogoEnviado=enviadoPre;
  window._portalPosJogoEnviado=enviadoPos;
  atualizarSinalLogoENotificacoesPortal();
}
function normalizarPortalDocumento(v){return String(v||'').trim().replace(/\s+/g,' ');}
function registroTemArquivoPortal(reg){return !!(reg && (reg.public_url || reg.storage_path));}
function atletaExtraNoRegistroPortal(reg,tipo='trabalho'){const r=AE.vinculo(aePortalId());return !!r&&r[tipo]===true&&portalDocumento2027(reg,AE.categoriaAno(r.ano_destino));}
function registroPadraoAnoPortal(reg){
  if(!atletaLogado||!reg)return false;
  const ano=normalizarPortalDocumento(anoAtleta(atletaLogado.row));
  const anos=Array.isArray(reg.anos_padrao)?reg.anos_padrao.map(normalizarPortalDocumento):[];
  return anos.includes(ano);
}
function portalDocumento2027(reg,cat){
 if(!reg||!portalChaveBanco2027(cat)||reg.categoria_id!==portalChaveBanco2027(cat)||!Array.isArray(reg.anos_padrao))return false;
 const labels={sub12:'sub 12',sub13:'sub 13',sub15:'sub 15'},minimos={sub12:['2015','2016','2017'],sub13:['2014'],sub15:['2012','2013']};
 const anos=reg.anos_padrao.map(String),label=String(reg.categoria_label||'').toLowerCase().replace(/\s+/g,' ').trim();
 return label===labels[cat]&&anos.length>0&&anos.every(a=>portalCategoriaAno2027(a)===cat)&&minimos[cat].every(a=>anos.includes(a));
}
function escolherRegistroDocumentoPortal(registros,tipo='trabalho'){
 if(!AE.estado.ready)return null;
 const cat=AE.categoria(aePortalId(),tipo);if(!cat)return null;
 return (registros||[]).filter(registroTemArquivoPortal).filter(r=>portalDocumento2027(r,cat)).sort((a,b)=>new Date(b.atualizado_em||0)-new Date(a.atualizado_em||0))[0]||null;
}
function documentoEstaVistoNoAcessoPortal(acessos, reg){
  const chave=chaveDocumentoPortal(reg);
  if(!chave||!Array.isArray(acessos))return false;
  return acessos.some(a=>String(a.chave_documento||a.storage_path||'')===chave);
}
async function documentoAtualVistoPortal(tipo, reg){
  if(!atletaLogado||!reg)return false;
  try{
    const {data,error}=await sb.from('portal_documentos_acessos')
      .select('acessos')
      .eq('nome_completo',atletaLogado.nomeCompleto)
      .eq('nascimento',atletaLogado.nascimento)
      .eq('tipo',tipo)
      .eq('categoria_id',reg.categoria_id||'')
      .maybeSingle();
    if(error){console.warn('Não foi possível verificar visualização do documento:',error);return false;}
    return documentoEstaVistoNoAcessoPortal(data&&data.acessos,data?reg:null);
  }catch(e){
    console.warn('Erro ao verificar visualização do documento:',e);
    return false;
  }
}
function aplicarEstadoBotaoDocumentoPortal(tipo){
  const btn = tipo==='trabalho' ? document.getElementById('portal-btn-trabalho') : document.getElementById('portal-btn-planejamento');
  const reg = tipo==='trabalho' ? documentosPortalAtleta.trabalho : documentosPortalAtleta.planejamento;
  const visto = tipo==='trabalho' ? !!documentosPortalAtleta.trabalhoVisto : !!documentosPortalAtleta.planejamentoVisto;
  if(!btn)return;
  btn.classList.remove('documento-visto','documento-novo');
  if(!reg){btn.style.display='none';return;}
  btn.style.display='inline-flex';
  btn.classList.add(visto?'documento-visto':'documento-novo');
  btn.title = visto ? 'Documento já visualizado' : 'Novo documento disponível';
}
async function carregarDocumentosPortalAtleta(){
  const box=document.getElementById('portal-documentos-buttons');
  const btnTrabalho=document.getElementById('portal-btn-trabalho');
  const btnPlanejamento=document.getElementById('portal-btn-planejamento');
  documentosPortalAtleta={trabalho:null,planejamento:null,trabalhoVisto:false,planejamentoVisto:false};
  if(!box||!atletaLogado){if(box)box.style.display='none';return;}
  box.style.display='none';
  if(btnTrabalho){btnTrabalho.style.display='none';btnTrabalho.classList.remove('documento-visto','documento-novo');}
  if(btnPlanejamento){btnPlanejamento.style.display='none';btnPlanejamento.classList.remove('documento-visto','documento-novo');}
  try{
    await AE.load();
    const [td,ps]=await Promise.all([
      sb.from('trabalhos_diarios').select('*'),
      sb.from('planejamentos_semanais').select('*')
    ]);
    if(!td.error) documentosPortalAtleta.trabalho=escolherRegistroDocumentoPortal(td.data||[],'trabalho');
    if(!ps.error) documentosPortalAtleta.planejamento=escolherRegistroDocumentoPortal(ps.data||[],'planejamento');

    const [trabalhoVisto, planejamentoVisto] = await Promise.all([
      documentosPortalAtleta.trabalho ? documentoAtualVistoPortal('trabalho_diario', documentosPortalAtleta.trabalho) : Promise.resolve(false),
      documentosPortalAtleta.planejamento ? documentoAtualVistoPortal('planejamento_semanal', documentosPortalAtleta.planejamento) : Promise.resolve(false)
    ]);
    documentosPortalAtleta.trabalhoVisto=trabalhoVisto;
    documentosPortalAtleta.planejamentoVisto=planejamentoVisto;

    aplicarEstadoBotaoDocumentoPortal('trabalho');
    aplicarEstadoBotaoDocumentoPortal('planejamento');
    box.style.display=(documentosPortalAtleta.trabalho||documentosPortalAtleta.planejamento)?'flex':'none';
    atualizarSinalLogoENotificacoesPortal();
  }catch(e){
    console.warn('Erro ao carregar trabalhos/planejamentos do atleta:',e);
    box.style.display='none';
  }
}
function urlDocumentoPortal(reg,bucket){
  if(!reg)return '';
  if(reg.public_url)return reg.public_url;
  if(reg.storage_path){
    try{const {data}=sb.storage.from(bucket).getPublicUrl(reg.storage_path);return data&&data.publicUrl?data.publicUrl:'';}catch(e){return '';}
  }
  return '';
}
function dataDocumentoPortal(reg){
  // Usa a data de referência salva pelo Sistema Principal.
  // Assim, abrir o PDF em outro dia continua contando para o dia/semana correta do treino.
  const referencia=String(reg?.data_referencia||'');
  let m=referencia.match(/^(\d{4}-\d{2}-\d{2})/);
  if(m)return m[1];
  const base=String(reg?.atualizado_em||reg?.criado_em||'');
  m=base.match(/^(\d{4}-\d{2}-\d{2})/);
  return m?m[1]:dataHojePortalISO();
}
function chaveDocumentoPortal(reg){
  return String(reg?.storage_path||reg?.public_url||reg?.arquivo_nome||'');
}
function atualizarListaAcessosPortal(acessos, novoAcesso){
  const lista=Array.isArray(acessos)?[...acessos]:[];
  const chave=novoAcesso.chave_documento;
  const idx=lista.findIndex(a=>String(a.chave_documento||a.storage_path||'')===chave);
  if(idx>=0){
    const item={...lista[idx]};
    const dias=Array.isArray(item.dias)?[...item.dias]:[];
    if(!dias.includes(novoAcesso.data_abertura)) dias.push(novoAcesso.data_abertura);
    item.dias=dias;
    item.ultimo_acesso_em=novoAcesso.ultimo_acesso_em;
    item.quantidade=(Number(item.quantidade)||0)+1;
    item.arquivo_nome=novoAcesso.arquivo_nome;
    item.storage_path=novoAcesso.storage_path;
    item.public_url=novoAcesso.public_url;
    item.data_documento=novoAcesso.data_documento;
    item.data_referencia=novoAcesso.data_referencia||novoAcesso.data_documento;
    lista[idx]=item;
  }else{
    lista.push({
      chave_documento:novoAcesso.chave_documento,
      arquivo_nome:novoAcesso.arquivo_nome,
      storage_path:novoAcesso.storage_path,
      public_url:novoAcesso.public_url,
      categoria_label:novoAcesso.categoria_label,
      data_documento:novoAcesso.data_documento,
      data_referencia:novoAcesso.data_referencia||novoAcesso.data_documento,
      dias:[novoAcesso.data_abertura],
      primeiro_acesso_em:novoAcesso.ultimo_acesso_em,
      ultimo_acesso_em:novoAcesso.ultimo_acesso_em,
      quantidade:1
    });
  }
  return lista;
}
async function registrarAcessoDocumentoPortal(tipo, reg, bucket){
  if(!atletaLogado || !reg) return;
  try{
    const agora=new Date().toISOString();
    const dataReferenciaDocumento=dataDocumentoPortal(reg);
    const url=urlDocumentoPortal(reg,bucket);
    const categoria=reg.categoria_id||'';
    const chaveDoc=chaveDocumentoPortal(reg);
    if(!chaveDoc) return;

    const {data:existente,error:selectError}=await sb.from('portal_documentos_acessos')
      .select('*')
      .eq('nome_completo',atletaLogado.nomeCompleto)
      .eq('nascimento',atletaLogado.nascimento)
      .eq('tipo',tipo)
      .eq('categoria_id',categoria)
      .maybeSingle();
    if(selectError){console.warn('Erro ao buscar acesso existente:',selectError);}

    const novoAcesso={
      chave_documento:chaveDoc,
      arquivo_nome:reg.arquivo_nome||'',
      storage_path:reg.storage_path||'',
      public_url:url||'',
      categoria_label:reg.categoria_label||'',
      data_documento:dataReferenciaDocumento,
      data_referencia:dataReferenciaDocumento,
      data_abertura:dataReferenciaDocumento,
      ultimo_acesso_em:agora
    };

    const acessos=atualizarListaAcessosPortal(existente?.acessos,novoAcesso);
    const payload={
      nome_completo:atletaLogado.nomeCompleto,
      nascimento:atletaLogado.nascimento,
      ano:anoAtleta(atletaLogado.row),
      tipo,
      categoria_id:categoria,
      categoria_label:reg.categoria_label||'',
      acessos,
      atualizado_em:agora
    };

    const {error}=await sb.from('portal_documentos_acessos').upsert(payload,{onConflict:'nome_completo,nascimento,tipo,categoria_id'});
    if(error)console.warn('Não foi possível registrar abertura do documento:',error);
  }catch(e){
    console.warn('Não foi possível registrar abertura do documento:', e);
  }
}
async function abrirTrabalhoDiarioPortal(){
  // Reserva a aba durante o clique: evita bloqueio de popup após a sincronização.
  const janela=window.open('about:blank','_blank');if(janela)janela.opener=null;
  try{await AE.load(true);}catch(e){if(janela)janela.close();alert(AE.estado.error);return;}
  await carregarDocumentosPortalAtleta();
  const reg=documentosPortalAtleta.trabalho;
  const url=urlDocumentoPortal(reg,'trabalhos-diarios');
  if(!url){if(janela)janela.close();return alert('Nenhum trabalho diário disponível.');}
  if(janela)janela.location.replace(url);else window.location.assign(url);
  registrarAcessoDocumentoPortal('trabalho_diario', reg, 'trabalhos-diarios').then(()=>{
    documentosPortalAtleta.trabalhoVisto=true;
    aplicarEstadoBotaoDocumentoPortal('trabalho');
    atualizarSinalLogoENotificacoesPortal();
  });
}
async function abrirPlanejamentoSemanalPortal(){
  // Reserva a aba durante o clique: evita bloqueio de popup após a sincronização.
  const janela=window.open('about:blank','_blank');if(janela)janela.opener=null;
  try{await AE.load(true);}catch(e){if(janela)janela.close();alert(AE.estado.error);return;}
  await carregarDocumentosPortalAtleta();
  const reg=documentosPortalAtleta.planejamento;
  const url=urlDocumentoPortal(reg,'planejamentos-semanais');
  if(!url){if(janela)janela.close();return alert('Nenhum planejamento semanal disponível.');}
  if(janela)janela.location.replace(url);else window.location.assign(url);
  registrarAcessoDocumentoPortal('planejamento_semanal', reg, 'planejamentos-semanais').then(()=>{
    documentosPortalAtleta.planejamentoVisto=true;
    aplicarEstadoBotaoDocumentoPortal('planejamento');
  });
}

function dataJogoGoleiroBR(v){
  const s=String(v||'').slice(0,10);
  const m=s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m?`${m[3]}/${m[2]}/${m[1]}`:s;
}
function rotuloJogoGoleiroPortal(jogo){
  const data=dataJogoGoleiroBR(jogo?.data_jogo);
  const adv=String(jogo?.adversario||'').trim()||'Adversário';
  return `${data} – ${adv}`;
}
async function carregarGoleiroInfoPortalAtleta(){
  goleiroInfoPortalAtleta=null;
  goleiroJogosPortalAtleta=[];
  const alvo=document.getElementById('portal-goleiro-info-inline');
  if(alvo)alvo.innerHTML='';
  if(!atletaLogado||!atletaLogado.nomeCompleto||!atletaLogado.nascimento)return;
  try{
    const [tec,jogos]=await Promise.all([
      sb.from('goleiros_informacoes_tecnicas')
        .select('*')
        .eq('nome_completo',atletaLogado.nomeCompleto)
        .eq('nascimento',atletaLogado.nascimento)
        .maybeSingle(),
      sb.from('goleiros_informacoes_jogos')
        .select('*')
        .eq('nome_completo',atletaLogado.nomeCompleto)
        .eq('nascimento',atletaLogado.nascimento)
        .order('data_jogo',{ascending:false})
        .order('atualizado_em',{ascending:false})
    ]);
    if(tec.error) console.warn('Informações técnicas de goleiro não carregadas:',tec.error.message);
    if(jogos.error) console.warn('Jogos do goleiro não carregados:',jogos.error.message);
    goleiroInfoPortalAtleta=tec.data||null;
    goleiroJogosPortalAtleta=Array.isArray(jogos.data)?jogos.data:[];
    renderGoleiroInfoInlinePortal();
  }catch(e){console.warn('Erro ao carregar informações de goleiro:',e);}
}
function renderGoleiroInfoInlinePortal(){
  const alvo=document.getElementById('portal-goleiro-info-inline');
  if(!alvo)return;
  const infoTecnica=String(goleiroInfoPortalAtleta?.informacoes_tecnicas||'').trim();
  const jogos=goleiroJogosPortalAtleta||[];
  if(!infoTecnica&&!jogos.length){alvo.innerHTML='';return;}
  const atualizado=goleiroInfoPortalAtleta?.atualizado_em?new Date(goleiroInfoPortalAtleta.atualizado_em).toLocaleDateString('pt-BR'):'';
  const blocoTecnica=infoTecnica?`<div class="portal-goleiro-info-bloco"><b>Informações Técnicas:</b><p>${escapeHTML(infoTecnica).replace(/\n/g,'<br>')}</p></div>`:'';
  let blocoJogo='';
  if(jogos.length){
    const primeiro=jogos[0];
    const opcoes=jogos.map((j,i)=>`<option value="${escapeHTML(String(j.id||i))}" ${i===0?'selected':''}>${escapeHTML(rotuloJogoGoleiroPortal(j))}</option>`).join('');
    blocoJogo=`<div class="portal-goleiro-info-bloco jogo"><b>Informações de jogo:</b><label class="portal-goleiro-jogo-select-wrap">Selecionar o jogo<select id="portal-goleiro-jogo-select" onchange="atualizarTextoJogoGoleiroPortal()">${opcoes}</select></label><p id="portal-goleiro-jogo-texto">${escapeHTML(String(primeiro.informacoes||'')).replace(/\n/g,'<br>')||'Sem texto neste jogo.'}</p></div>`;
  }
  alvo.innerHTML=`<section class="portal-goleiro-inline-card"><div class="portal-goleiro-inline-title"><strong>Goleiros</strong>${atualizado?`<small>Atualizado em ${escapeHTML(atualizado)}</small>`:''}</div>${blocoTecnica}${blocoJogo}</section>`;
}
function atualizarTextoJogoGoleiroPortal(){
  const sel=document.getElementById('portal-goleiro-jogo-select');
  const texto=document.getElementById('portal-goleiro-jogo-texto');
  if(!sel||!texto)return;
  const jogo=(goleiroJogosPortalAtleta||[]).find(j=>String(j.id)===String(sel.value))||goleiroJogosPortalAtleta[0];
  const body=String(jogo?.informacoes||'').trim();
  texto.innerHTML=body?escapeHTML(body).replace(/\n/g,'<br>'):'Sem texto neste jogo.';
}
const PREPARACAO_FISICA_TABELA = 'portal_preparacao_fisica';
let preparacaoFisicaRespostasAtuais = [];
function preparacaoFisicaDataISO(){return dataHojePortalISO ? dataHojePortalISO() : new Date().toISOString().slice(0,10);}
async function carregarRespostaPreparacaoFisicaPortal(){
  preparacaoFisicaRespostasAtuais=[];
  const alvo=document.getElementById('preparacao-fisica-resposta-inline');
  if(alvo)alvo.innerHTML='';
  if(!atletaLogado||!atletaLogado.nomeCompleto||!atletaLogado.nascimento)return;
  try{
    const hoje=preparacaoFisicaDataISO();
    const {data,error}=await sb.from(PREPARACAO_FISICA_TABELA)
      .select('*')
      .eq('nome_completo',atletaLogado.nomeCompleto)
      .eq('nascimento',atletaLogado.nascimento)
      .gte('resposta_ate',hoje)
      .order('atualizado_em',{ascending:false})
      .limit(20);
    if(error){console.warn('Resposta da preparação física não carregada:',error.message);return;}
    preparacaoFisicaRespostasAtuais=(data||[]).filter(r=>String(r.resposta||'').trim());
    renderRespostaPreparacaoFisicaPortal();
  }catch(e){console.warn('Erro ao carregar resposta da preparação física:',e);}
}
function renderRespostaPreparacaoFisicaPortal(){
  const alvo=document.getElementById('preparacao-fisica-resposta-inline');
  if(!alvo)return;
  const respostas=(preparacaoFisicaRespostasAtuais||[]).filter(r=>String(r.resposta||'').trim());
  if(!respostas.length){alvo.innerHTML='';return;}
  const cards=respostas.map((r,idx)=>{
    const resposta=String(r.resposta||'').trim();
    const ate=r.resposta_ate?String(r.resposta_ate).slice(0,10).split('-').reverse().join('/'):'';
    const enviado=r.atualizado_em?new Date(r.atualizado_em).toLocaleDateString('pt-BR'):'';
    return `<section class="preparacao-resposta-card ${idx===0?'principal':''}"><strong>${idx===0?'Orientação da Preparação Física':'Orientação anterior '+(idx+1)}</strong><p>${escapeHTML(resposta).replace(/\n/g,'<br>')}</p><div class="preparacao-resposta-meta">${enviado?`<small>Respondido em ${escapeHTML(enviado)}</small>`:''}${ate?`<small>Visível até ${escapeHTML(ate)}</small>`:''}</div></section>`;
  }).join('');
  alvo.innerHTML=`<div class="preparacao-respostas-lista">${cards}</div>`;
}
function criarModalPreparacaoFisicaPortal(){
  let modal=document.getElementById('portal-preparacao-modal');
  if(!modal){
    modal=document.createElement('div');
    modal.id='portal-preparacao-modal';
    modal.className='portal-preparacao-overlay';
    document.body.appendChild(modal);
    modal.addEventListener('click',e=>{if(e.target===modal)fecharPreparacaoFisicaPortal();});
  }
  return modal;
}
function fecharPreparacaoFisicaPortal(){const modal=document.getElementById('portal-preparacao-modal');if(modal)modal.style.display='none';}
function abrirPreparacaoFisicaPortal(){
  if(!garantirAtletaLogado())return;
  const modal=criarModalPreparacaoFisicaPortal();
  const respostas=(preparacaoFisicaRespostasAtuais||[]).filter(r=>String(r.resposta||'').trim());
  const respostaHtml=respostas.length?`<div class="preparacao-modal-resposta"><strong>Orientações atuais</strong>${respostas.map((r,i)=>`<p><b>${i+1}.</b> ${escapeHTML(String(r.resposta||'')).replace(/\n/g,'<br>')}</p>`).join('')}</div>`:'';
  modal.innerHTML=`<div class="portal-preparacao-card"><button class="portal-preparacao-close" onclick="fecharPreparacaoFisicaPortal()">×</button><div class="portal-preparacao-head"><img src="logo.png" alt="CFA Prosol"><div><h2>Preparação Física</h2><p>Queixas de dores e observações para o preparador físico</p></div></div><div class="portal-preparacao-body">${respostaHtml}<label for="preparacao-queixa-texto">Descreva sua queixa de dor:</label><textarea id="preparacao-queixa-texto" placeholder="Ex: Estou com dor na coluna, joelho, posterior... Descreva quando começou e o que sente."></textarea><button onclick="salvarQueixaPreparacaoFisicaPortal()">Enviar para preparação física</button><div id="preparacao-fisica-msg" class="portal-diario-msg"></div></div></div>`;
  modal.style.display='flex';
}
async function salvarQueixaPreparacaoFisicaPortal(){
  if(!garantirAtletaLogado())return;
  const texto=String(document.getElementById('preparacao-queixa-texto')?.value||'').trim();
  const msg=document.getElementById('preparacao-fisica-msg');
  if(!texto){if(msg)msg.textContent='Descreva a queixa antes de enviar.';return;}
  const btn=document.querySelector('#portal-preparacao-modal .portal-preparacao-body button');
  if(btn){btn.disabled=true;btn.textContent='Enviando...';}
  const payload={
    nome_completo:atletaLogado.nomeCompleto,
    nascimento:atletaLogado.nascimento,
    apelido:apelido(atletaLogado.row),
    ano:anoAtleta(atletaLogado.row),
    queixa:texto,
    status:'pendente',
    visto_atleta:false,
    atualizado_em:new Date().toISOString()
  };
  try{
    const {error}=await sb.from(PREPARACAO_FISICA_TABELA).insert(payload);
    if(error)throw error;
    if(msg)msg.textContent='Queixa enviada com sucesso.';
    setTimeout(fecharPreparacaoFisicaPortal,700);
  }catch(e){console.error(e);if(msg)msg.textContent='Erro ao enviar. Tente novamente.';}
  finally{if(btn){btn.disabled=false;btn.textContent='Enviar para preparação física';}}
}
function mostrarFicha(row){document.getElementById('login-screen').classList.remove('active');document.getElementById('ficha-screen').classList.add('active');atualizarBotoesQuestionariosPortal();carregarDocumentosPortalAtleta();setTimeout(()=>{carregarGoleiroInfoPortalAtleta();carregarRespostaPreparacaoFisicaPortal();},0);document.getElementById('portal-atleta-logado').textContent=apelido(row);const avals=avaliacoesAtleta(row);const resumo=avals.length?`<div class="section-title">Resumo da Última Avaliação</div><div class="resumo-grid">${card('Peso','peso',avals,' Kg',false,null,'sem-cor')}${card('Altura','altura',avals,' m',false,null,'sem-cor')}${card('Alt. Predita','predita',avals,' m',false,null,'sem-cor')}${card('% Gordura','gordura',avals,'',true,row)}${card('Resistência','distancia',avals,' m',false,row)}${card('Potência','salto',avals,' m',false,row)}${card('Aceleração','aceleracao',avals,' s',true,row)}${card('Velocidade','velocidade',avals,' s',true,row)}${card('Agilidade','agilidade',avals,' s',true,row)}</div><div class="section-title">Comparativo das Avaliações</div><div class="comp-wrap"><table class="comparativo"><thead><tr><th>Data</th><th>Peso</th><th>Altura</th><th>Gordura</th><th>Dist.</th><th>Salto</th><th>Acel.</th><th>Veloc.</th><th>Agil.</th></tr></thead><tbody>${avals.map(a=>`<tr><td>${escapeHTML(a.data)}</td><td>${escapeHTML(a.peso)}</td><td>${escapeHTML(a.altura)}</td><td>${escapeHTML(a.gordura)}</td><td>${escapeHTML(a.distancia)}</td><td>${escapeHTML(a.salto)}</td><td>${escapeHTML(a.aceleracao)}</td><td>${escapeHTML(a.velocidade)}</td><td>${escapeHTML(a.agilidade)}</td></tr>`).join('')}</tbody></table></div>`:'<div class="aviso">Nenhuma avaliação física encontrada.</div>';document.getElementById('ficha-container').innerHTML=`<div class="ficha-wrap"><div class="foto-area"><img src="${foto(row)}" onerror="this.src='logo.png'" alt="${escapeHTML(nomeCompleto(row))}" title="Clique duas vezes para abrir a foto"></div><div class="dados-area"><h1 class="apelido">${escapeHTML(apelido(row))}</h1><div class="nome-completo">${escapeHTML(nomeCompleto(row))}</div><div class="info-grid"><p><strong>Ano:</strong> ${escapeHTML(anoAtleta(row))}</p><p><strong>Nascimento:</strong> ${escapeHTML(nascimento(row))}</p><p><strong>Posição:</strong> ${escapeHTML(posicao(row))}</p><p><strong>Cidade:</strong> ${escapeHTML(cidade(row))}</p></div><div id="portal-goleiro-info-inline" class="portal-goleiro-inline"></div><div id="preparacao-fisica-resposta-inline"></div>${resumo}<div class="preparacao-fisica-area"><button type="button" class="preparacao-fisica-btn" onclick="abrirPreparacaoFisicaPortal()">Preparação Física</button></div></div></div>`;
 ligarDuploCliqueFotoPortal(foto(row));
}
function ligarDuploCliqueFotoPortal(url){
 const img=document.querySelector('#ficha-container .foto-area img');
 if(!img) return;
 img.style.cursor='pointer';
 const abrir=function(e){
  if(e) e.preventDefault();
  const u=String(url||img.getAttribute('src')||'').trim();
  if(!u || /logo\.png$/i.test(u.split('?')[0])) return;
  window.open(u,'_blank','noopener');
 };
 img.ondblclick=abrir;
 let last=0;
 img.addEventListener('click',function(){
  const n=Date.now();
  if(n-last<450){ abrir(); last=0; } else last=n;
 });
}
function sairPortalAtleta(){portalCalendarioVersao++;portalCalendarioPendente=null;portalCalendarioStatus('');portalTreinoCache={iso:'',loaded:false,ok:false};portalJogoCache={key:'',loadedAt:0,config:null,promise:null};sessionStorage.removeItem('portal_atleta_logado');portalLimparLoginLocal();atletaLogado=null;window._portalPsrEnviado=false;window._portalPseEnviado=false;window._portalPreJogoEnviado=false;window._portalPosJogoEnviado=false;documentosPortalAtleta={trabalho:null,planejamento:null,trabalhoVisto:false,planejamentoVisto:false};atualizarSinalLogoENotificacoesPortal();const actionPanel=document.getElementById('portal-action-panel');if(actionPanel)actionPanel.style.display='none';const docs=document.getElementById('portal-documentos-buttons');if(docs)docs.style.display='none';goleiroInfoPortalAtleta=null;preparacaoFisicaRespostasAtuais=[];fecharPreparacaoFisicaPortal();document.getElementById('ficha-screen').classList.remove('active');document.getElementById('login-screen').classList.add('active');document.getElementById('login-senha').value='';resetarOlhoSenhaPortal();const chk=document.getElementById('login-manter-conectado');if(chk)chk.checked=true;}
async function tentarRestaurarSessao(){const s=sessionStorage.getItem('portal_atleta_logado');if(!s)return;try{const obj=JSON.parse(s);const row=atletasBanco.find(r=>nomeCompleto(r)===obj.nomeCompleto&&nascimento(r)===obj.nascimento);if(row)mostrarFicha(row);}catch(e){}}

function portalEhAppNativo(){
 try{return !!(window.CFA_PORTAL_APP&&window.CFA_PORTAL_APP.nativo)||!!(window.Capacitor&&window.Capacitor.isNativePlatform&&window.Capacitor.isNativePlatform());}
 catch(e){return false;}
}
function contagemPendenciasPortal(){
 let n=0;
 if(atletaLogado){
  if(portalDentroHorario('psr') && !window._portalPsrEnviado) n++;
  if(portalDentroHorario('pse') && !window._portalPseEnviado) n++;
  if(documentosPortalAtleta.trabalho && !documentosPortalAtleta.trabalhoVisto) n++;
  if(documentosPortalAtleta.planejamento && !documentosPortalAtleta.planejamentoVisto) n++;
 }
 return n;
}
function atualizarSinalLogoENotificacoesPortal(){
 const n=contagemPendenciasPortal();
 const payload={
  logado:!!atletaLogado,
  coordenacao:!!(atletaLogado&&atletaLogado.coordenacao),
  nomeCompleto: atletaLogado?String(atletaLogado.nomeCompleto||''):'',
  nascimento: atletaLogado?String(atletaLogado.nascimento||''):'',
  ano: atletaLogado&&atletaLogado.row?String(anoAtleta(atletaLogado.row)||''):'',
  psrPendente: !!(atletaLogado && portalDentroHorario('psr') && !window._portalPsrEnviado),
  psePendente: !!(atletaLogado && portalDentroHorario('pse') && !window._portalPseEnviado),
  psrNaoEnviadoHoje: !!(atletaLogado && !window._portalPsrEnviado && !(atletaLogado&&atletaLogado.coordenacao)),
  pseNaoEnviadoHoje: !!(atletaLogado && !window._portalPseEnviado && !(atletaLogado&&atletaLogado.coordenacao)),
  trabalhoNovo: !!(documentosPortalAtleta.trabalho && !documentosPortalAtleta.trabalhoVisto),
  planejamentoNovo: !!(documentosPortalAtleta.planejamento && !documentosPortalAtleta.planejamentoVisto),
  trabalhoChave: documentosPortalAtleta.trabalho ? String(documentosPortalAtleta.trabalho.id||documentosPortalAtleta.trabalho.public_url||documentosPortalAtleta.trabalho.storage_path||'') : '',
  planejamentoChave: documentosPortalAtleta.planejamento ? String(documentosPortalAtleta.planejamento.id||documentosPortalAtleta.planejamento.public_url||documentosPortalAtleta.planejamento.storage_path||'') : '',
  pendencias:n
 };
 try{ if(window.CFA_PORTAL_APP && typeof window.CFA_PORTAL_APP.sincronizarAlertas==='function') window.CFA_PORTAL_APP.sincronizarAlertas(payload); }catch(e){}
}

function atualizarStatusAppPortal(){
  const el=document.getElementById('portal-app-status');
  if(!el)return;
  const cap=!!window.Capacitor;
  const nat=!!(window.CFA_PORTAL_APP&&window.CFA_PORTAL_APP.nativo);
  const st=(window.CFA_PORTAL_APP&&window.CFA_PORTAL_APP.status)||'';
  const tok=(window.CFA_PORTAL_APP&&window.CFA_PORTAL_APP.fcmToken)?'token ok':'sem token';
  el.textContent=(nat?'APK nativo':'NÃO é o APK')+' · '+tok+(st?' · '+st:'')+(cap?'':' · sem Capacitor');
}
window.addEventListener('DOMContentLoaded',async()=>{sessionStorage.removeItem('portal_atleta_logado');resetarOlhoSenhaPortal();iniciarEnterLoginPortal();const chk=document.getElementById('login-manter-conectado');if(chk)chk.checked=true;atualizarStatusAppPortal();setInterval(atualizarStatusAppPortal,1500);await carregarAtletas();await tentarLoginLocalSalvo();setInterval(()=>{if(atletaLogado){atualizarBotoesQuestionariosPortal();carregarDocumentosPortalAtleta();}},180000);});


/* === PSR / PSE - Relatório diário do atleta === */
function dataHojePortalISO(){
  const d=new Date();
  const off=d.getTimezoneOffset();
  const local=new Date(d.getTime()-off*60000);
  return local.toISOString().slice(0,10);
}
function dataHojePortalBR(){
  const iso=dataHojePortalISO();
  const [a,m,d]=iso.split('-');
  return `${d}/${m}/${a}`;
}
function garantirAtletaLogado(){
  if(!atletaLogado||!atletaLogado.nomeCompleto||!atletaLogado.nascimento){
    alert('Faça login novamente para preencher.');
    return false;
  }
  return true;
}
function criarModalPortalDiario(){
  let modal=document.getElementById('portal-diario-modal');
  if(!modal){
    modal=document.createElement('div');
    modal.id='portal-diario-modal';
    modal.className='portal-diario-overlay';
    document.body.appendChild(modal);
    // PSR/PSE: fecha so no X ou ao salvar
  }
  return modal;
}
function portalModalDiarioAberto(){
  const modal=document.getElementById('portal-diario-modal');
  return !!(modal && modal.style.display !== 'none' && getComputedStyle(modal).display !== 'none');
}
function registrarHistoricoModalDiarioPortal(){
  if(!window.history || !history.pushState)return;
  if(window.__portalDiarioHistoryPushed)return;
  try{
    history.pushState({portalModalDiario:true},'',location.href);
    window.__portalDiarioHistoryPushed=true;
  }catch(e){console.warn('Histórico do modal indisponível:',e);}
}
function fecharModalDiario(){
  const modal=document.getElementById('portal-diario-modal');
  if(modal)modal.style.display='none';
}
if(!window.__portalBackModalReady){
  window.__portalBackModalReady=true;
  window.addEventListener('popstate',()=>{
    if(portalModalDiarioAberto()){
      fecharModalDiario();
      window.__portalDiarioHistoryPushed=false;
    }
  });
}

function opcoesNota(max){
  let html='<option value="">Selecione...</option>';
  for(let i=0;i<=max;i++)html+=`<option value="${i}">${i}</option>`;
  return html;
}
async function buscarRespostaDiariaPortal(data=dataHojePortalISO()){
  if(!garantirAtletaLogado())return null;
  const {data:res,error}=await sb.from('portal_respostas_diarias')
    .select('*')
    .eq('nome_completo',atletaLogado.nomeCompleto)
    .eq('nascimento',atletaLogado.nascimento)
    .eq('data',data)
    .maybeSingle();
  if(error){console.error(error);return null;}
  return res;
}
async function salvarRespostaDiariaPortal(tipo,valor){
  if(!garantirAtletaLogado())return false;
  if(!['psr','pse','pre_jogo','pos_jogo'].includes(tipo))return false;
  await portalCarregarTreinoHoje();if(!portalDentroHorario(tipo)){alert('Questionário indisponível para sua categoria neste dia/horário.');return false;}
  const data=dataHojePortalISO();
  const existente=await buscarRespostaDiariaPortal(data);
  const payload={
    nome_completo:atletaLogado.nomeCompleto,
    nascimento:atletaLogado.nascimento,
    data,
    psr:(existente&&existente.psr)||{},
    pse:(existente&&existente.pse)||{},
    pre_jogo:(existente&&existente.pre_jogo)||{},
    pos_jogo:(existente&&existente.pos_jogo)||{},
    atualizado_em:new Date().toISOString()
  };
  payload[tipo]=valor;
  const {error}=await sb.from('portal_respostas_diarias').upsert(payload,{onConflict:'nome_completo,nascimento,data'});
  if(error){console.error(error);alert('Erro ao salvar. Tente novamente.');return false;}
  return true;
}
function psrEscalaMelhorNoAlto(nome){
  return ['psr_sono','psr_motivacao'].includes(nome);
}
function psrRotulosEscala(nome){
  const positivos = ['Muito ruim','Ruim','Regular','Médio','Bom','Muito bom'];
  const carga = ['Nenhuma','Muito pouco','Pouco','Médio','Alto','Muito alto'];
  if(psrEscalaMelhorNoAlto(nome)) return positivos;
  return carga;
}
function psrCarinhaSVG(nota, melhorNoAlto){
  const cores = ['#dc2626','#f97316','#f59e0b','#eab308','#65a30d','#16a34a'];
  const nivel = melhorNoAlto ? nota : (5 - nota);
  const cor = cores[nivel];
  const olhos = nivel <= 1 ? 'x' : 'o';
  const boca = nivel <= 1 ? 'sad' : (nivel === 2 ? 'meh' : (nivel === 3 ? 'ok' : 'smile'));
  let bocaPath = 'M10 21 Q16 26 22 21';
  if(boca === 'ok') bocaPath = 'M10 21 Q16 24 22 21';
  if(boca === 'meh') bocaPath = 'M10 22 H22';
  if(boca === 'sad') bocaPath = 'M10 24 Q16 19 22 24';
  const olhoEsq = olhos === 'x'
    ? '<path d="M9 11 L13 15 M13 11 L9 15" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>'
    : '<circle cx="11" cy="13" r="1.7" fill="#fff"/>';
  const olhoDir = olhos === 'x'
    ? '<path d="M19 11 L23 15 M23 11 L19 15" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>'
    : '<circle cx="21" cy="13" r="1.7" fill="#fff"/>';
  return `<svg class="psr-face" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="14" fill="${cor}"></circle>${olhoEsq}${olhoDir}<path d="${bocaPath}" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></svg>`;
}
function togglePsrAjuda(ev){
  ev.preventDefault();
  ev.stopPropagation();
  const wrap = ev.currentTarget.closest('.psr-ajuda');
  if(!wrap) return;
  const aberto = wrap.classList.contains('aberta');
  document.querySelectorAll('.psr-ajuda.aberta').forEach(el => el.classList.remove('aberta'));
  if(!aberto) wrap.classList.add('aberta');
}
if(!window.__psrAjudaFora){
  window.__psrAjudaFora = true;
  document.addEventListener('click', function(e){
    if(e.target.closest && e.target.closest('.psr-ajuda')) return;
    document.querySelectorAll('.psr-ajuda.aberta').forEach(el => el.classList.remove('aberta'));
  });
}
function psrEscalaHTML(nome,label,valorAtual){
  const rotulos = psrRotulosEscala(nome);
  const melhorNoAlto = psrEscalaMelhorNoAlto(nome);
  const polaridade = melhorNoAlto ? 'melhor' : 'pior';
  const ajuda = nome === 'psr_fadiga'
    ? `<span class="psr-ajuda"><button type="button" class="psr-ajuda-btn" onclick="togglePsrAjuda(event)" aria-label="O que é fadiga?">?</button><span class="psr-ajuda-texto"><b>Sensação de desgaste:</b> Representa o nível de cansaço físico e mental acumulado que o corpo ainda carrega de esforços anteriores.</span></span>`
    : '';
  return `<div class="psr-scale-row"><div class="psr-scale-title">${label}${ajuda}</div><div class="psr-scale-options psr-pol-${polaridade}">${[0,1,2,3,4,5].map(v=>`<label><input type="radio" name="${nome}" value="${v}" ${String(valorAtual)===String(v)?'checked':''}><span class="psr-opt psr-n${v}">${psrCarinhaSVG(v,melhorNoAlto)}<strong>${v}</strong><small>${rotulos[v]}</small></span></label>`).join('')}</div></div>`;
}
function psrValorSelecionado(nome){
  const el=document.querySelector(`input[name="${nome}"]:checked`);
  return el?Number(el.value):null;
}
async function abrirModalPSR(){
  if(!garantirAtletaLogado())return;
  await portalCarregarTreinoHoje();
  if(!portalDentroHorario('psr')){alert(portalMensagemIndisponivel('psr'));return;}
  const existente=await buscarRespostaDiariaPortal();
  const psr=(existente&&existente.psr)||{};
  const modal=criarModalPortalDiario();
  modal.innerHTML=`<div class="portal-diario-card portal-psr-card"><button class="portal-diario-close" onclick="fecharModalDiario()">×</button><h2>PSR</h2><p class="portal-diario-sub">Percepção Subjetiva de Recuperação - ${dataHojePortalBR()}</p><div class="psr-scale-list">${psrEscalaHTML('psr_sono','Qualidade do sono',psr.sono)}${psrEscalaHTML('psr_fadiga','Fadiga',psr.fadiga)}${psrEscalaHTML('psr_dor','Dor muscular',psr.dor_muscular)}<label class="psr-dor-desc">Caso tenha dor, descreva<textarea id="psr-dor-desc" placeholder="Ex: panturrilha, posterior, joelho...">${escapeHTML(psr.dor_descricao||'')}</textarea></label>${psrEscalaHTML('psr_estresse','Estresse mental',psr.estresse_mental)}${psrEscalaHTML('psr_motivacao','Motivação para o treino',psr.motivacao)}</div><button class="portal-diario-save" onclick="salvarPSRPortal()">Salvar PSR</button><div id="portal-diario-msg" class="portal-diario-msg"></div></div>`;
  modal.style.display='flex';
  registrarHistoricoModalDiarioPortal();
}
async function salvarPSRPortal(){
  const sono=psrValorSelecionado('psr_sono');
  const fadiga=psrValorSelecionado('psr_fadiga');
  const dor=psrValorSelecionado('psr_dor');
  const estresse=psrValorSelecionado('psr_estresse');
  const motivacao=psrValorSelecionado('psr_motivacao');
  if([sono,fadiga,dor,estresse,motivacao].some(v=>v===null)){
    document.getElementById('portal-diario-msg').textContent='Preencha todas as notas.';
    return;
  }
  const valor={
    sono,
    fadiga,
    dor_muscular:dor,
    dor_descricao:document.getElementById('psr-dor-desc').value.trim(),
    estresse_mental:estresse,
    motivacao,
    preenchido_em:new Date().toISOString()
  };
  if(await salvarRespostaDiariaPortal('psr',valor)){
    document.getElementById('portal-diario-msg').textContent='PSR salvo com sucesso.';
    atualizarBotoesQuestionariosPortal();
    setTimeout(fecharModalDiario,650);
  }
}
async function abrirModalPSE(){
  if(!garantirAtletaLogado())return;
  await portalCarregarTreinoHoje();
  if(!portalDentroHorario('pse')){alert(portalMensagemIndisponivel('pse'));return;}
  const existente=await buscarRespostaDiariaPortal();
  const pse=(existente&&existente.pse)||{};
  const desempenhoAtual=pse.desempenho_treino;
  const desempenhoOpcoes=[
    {valor:9,titulo:'DM',texto:'Lesionado'},
    {valor:1,titulo:'1',texto:'Muito fraco'},
    {valor:2,titulo:'2',texto:'Fraco'},
    {valor:3,titulo:'3',texto:'Médio'},
    {valor:4,titulo:'4',texto:'Bom'},
    {valor:5,titulo:'5',texto:'Muito bom'}
  ];
  const modal=criarModalPortalDiario();
  // Mantém campos já existentes no objeto PSE caso o atleta edite uma resposta.
  modal.__portalPseOriginal=pse;
  modal.innerHTML=`<div class="portal-diario-card portal-pse-card"><button class="portal-diario-close" onclick="fecharModalDiario()">×</button><h2>PSE</h2><p class="portal-diario-sub">Percepção Subjetiva de Esforço - ${dataHojePortalBR()}</p><div class="portal-diario-question">Qual seu desempenho no treino de hoje?</div><div class="pse-options pse-desempenho-options" role="radiogroup" aria-label="Desempenho no treino">${desempenhoOpcoes.map(o=>`<label title="${o.titulo==='DM'?'DM — lesionado (só fortalecimento)':o.titulo+' — '+o.texto}"><input type="radio" name="pse-desempenho" value="${o.valor}" aria-label="${o.titulo==='DM'?'DM — lesionado (só fortalecimento)':o.titulo+' — '+o.texto}" ${String(desempenhoAtual)===String(o.valor)?'checked':''}><span><strong>${o.titulo}</strong><small>${o.texto}</small></span></label>`).join('')}</div><div class="portal-diario-question">Como foi seu treino hoje?</div><div class="pse-options">${[
    ['0','Repouso absoluto'],['1','Muito leve'],['2','Leve'],['3','Moderado'],['4','Um pouco pesado'],['5','Pesado'],['6','Muito pesado'],['7','Esforço máximo']
  ].map(([v,t])=>`<label><input type="radio" name="pse-valor" value="${v}"><span><strong>${v}</strong>${t}</span></label>`).join('')}</div><button class="portal-diario-save" onclick="salvarPSEPortal()">Salvar PSE</button><div id="portal-diario-msg" class="portal-diario-msg"></div></div>`;
  modal.style.display='flex';
  registrarHistoricoModalDiarioPortal();
  if(pse.valor!==undefined&&pse.valor!==null){const r=modal.querySelector(`input[name="pse-valor"][value="${pse.valor}"]`);if(r)r.checked=true;}
}
async function salvarPSEPortal(){
  const desempenhoSel=document.querySelector('input[name="pse-desempenho"]:checked');
  const sel=document.querySelector('input[name="pse-valor"]:checked');
  const msg=document.getElementById('portal-diario-msg');
  if(!desempenhoSel){if(msg)msg.textContent='Selecione seu desempenho no treino.';return;}
  if(!sel){if(msg)msg.textContent='Selecione como foi seu treino (PSE).';return;}
  const textos=['Repouso absoluto','Muito leve','Leve','Moderado','Um pouco pesado','Pesado','Muito pesado','Esforço máximo'];
  const codigoDesempenho=Number(desempenhoSel.value);
  const descricoesDesempenho={1:'Muito fraco',2:'Fraco',3:'Médio',4:'Bom',5:'Muito bom',9:'DM — lesionado (só fortalecimento)'};
  const modal=document.getElementById('portal-diario-modal');
  const pseOriginal=modal&&modal.__portalPseOriginal&&typeof modal.__portalPseOriginal==='object'?modal.__portalPseOriginal:{};
  const valor={
    ...pseOriginal,
    valor:Number(sel.value),
    descricao:textos[Number(sel.value)]||'',
    desempenho_treino:codigoDesempenho,
    desempenho_treino_descricao:descricoesDesempenho[codigoDesempenho]||'',
    preenchido_em:new Date().toISOString()
  };
  if(await salvarRespostaDiariaPortal('pse',valor)){
    if(msg)msg.textContent='PSE salvo com sucesso.';
    atualizarBotoesQuestionariosPortal();
    setTimeout(fecharModalDiario,650);
  }
}

const PORTAL_JOGO_LEGENDA={1:'Muito fraco',2:'Fraco',3:'Médio',4:'Bom',5:'Muito bom'};
function portalJogoEscalaHTML(nome,valorAtual,incluirNaoEntrou=false){
  const opcoes=[1,2,3,4,5].map(valor=>({valor:String(valor),titulo:String(valor),texto:PORTAL_JOGO_LEGENDA[valor]}));
  if(incluirNaoEntrou)opcoes.push({valor:'nao_entrou',titulo:'-',texto:'Não entrou'});
  const classeCinco=incluirNaoEntrou?'':' jogo-nota-options-5';
  return `<div class="pse-options pse-desempenho-options jogo-nota-options${classeCinco}" role="radiogroup" aria-label="${nome==='jogo-pos-nota'?'Nota do desempenho pós-jogo':'Nota de 1 a 5'}">${opcoes.map(o=>{const textoA11y=o.valor==='nao_entrou'?'Não entrou no jogo':o.titulo+' — '+o.texto;return `<label title="${textoA11y}"><input type="radio" name="${nome}" value="${o.valor}" aria-label="${textoA11y}" ${String(valorAtual)===String(o.valor)?'checked':''}><span><strong>${o.titulo}</strong><small>${o.texto}</small></span></label>`;}).join('')}</div>`;
}
async function abrirModalPreJogo(){
  if(!garantirAtletaLogado())return;
  await portalCarregarTreinoHoje();
  if(!portalDentroHorario('pre_jogo')){alert(portalMensagemIndisponivel('pre_jogo'));return;}
  const existente=await buscarRespostaDiariaPortal();
  const pre=(existente&&existente.pre_jogo)||{};
  const modal=criarModalPortalDiario();
  modal.innerHTML=`<div class="portal-diario-card portal-pse-card portal-jogo-card"><button class="portal-diario-close" onclick="fecharModalDiario()">×</button><h2>Pré-Jogo</h2><p class="portal-diario-sub">Avaliação antes do jogo - ${dataHojePortalBR()}</p><div class="portal-diario-question">Nível de confiança</div>${portalJogoEscalaHTML('jogo-confianca',pre.confianca,false)}<div class="portal-diario-question">Nível de nervosismo</div>${portalJogoEscalaHTML('jogo-nervosismo',pre.nervosismo,false)}<button class="portal-diario-save" onclick="salvarPreJogoPortal()">Salvar Pré-Jogo</button><div id="portal-diario-msg" class="portal-diario-msg"></div></div>`;
  modal.style.display='flex';
  registrarHistoricoModalDiarioPortal();
}
async function salvarPreJogoPortal(){
  const confiancaSel=document.querySelector('input[name="jogo-confianca"]:checked');
  const nervosismoSel=document.querySelector('input[name="jogo-nervosismo"]:checked');
  const msg=document.getElementById('portal-diario-msg');
  if(!confiancaSel||!nervosismoSel){if(msg)msg.textContent='Selecione uma nota para confiança e nervosismo.';return;}
  const confianca=Number(confiancaSel.value),nervosismo=Number(nervosismoSel.value);
  const valor={confianca,confianca_descricao:PORTAL_JOGO_LEGENDA[confianca],nervosismo,nervosismo_descricao:PORTAL_JOGO_LEGENDA[nervosismo],categoria_jogo:portalTreinoCache.game?.jogo_categoria||null,preenchido_em:new Date().toISOString()};
  if(await salvarRespostaDiariaPortal('pre_jogo',valor)){
    if(msg)msg.textContent='Pré-Jogo salvo com sucesso.';
    atualizarBotoesQuestionariosPortal();
    setTimeout(fecharModalDiario,650);
  }
}
async function abrirModalPosJogo(){
  if(!garantirAtletaLogado())return;
  await portalCarregarTreinoHoje();
  if(!portalDentroHorario('pos_jogo')){alert(portalMensagemIndisponivel('pos_jogo'));return;}
  const existente=await buscarRespostaDiariaPortal();
  const pos=(existente&&existente.pos_jogo)||{};
  const notaAtual=pos.status==='nao_entrou'?'nao_entrou':pos.valor;
  const modal=criarModalPortalDiario();
  modal.innerHTML=`<div class="portal-diario-card portal-pse-card portal-jogo-card"><button class="portal-diario-close" onclick="fecharModalDiario()">×</button><h2>Pós-Jogo</h2><p class="portal-diario-sub">Avaliação após o jogo - ${dataHojePortalBR()}</p><div class="portal-diario-question">Qual sua nota para seu desempenho?</div>${portalJogoEscalaHTML('jogo-pos-nota',notaAtual,true)}<button class="portal-diario-save" onclick="salvarPosJogoPortal()">Salvar Pós-Jogo</button><div id="portal-diario-msg" class="portal-diario-msg"></div></div>`;
  modal.style.display='flex';
  registrarHistoricoModalDiarioPortal();
}
async function salvarPosJogoPortal(){
  const sel=document.querySelector('input[name="jogo-pos-nota"]:checked');
  const msg=document.getElementById('portal-diario-msg');
  if(!sel){if(msg)msg.textContent='Selecione uma nota ou “-” se não entrou no jogo.';return;}
  const naoEntrou=sel.value==='nao_entrou';
  const nota=naoEntrou?null:Number(sel.value);
  const valor={valor:nota,status:naoEntrou?'nao_entrou':'jogou',descricao:naoEntrou?'Não entrou':PORTAL_JOGO_LEGENDA[nota],nao_entrou:naoEntrou,categoria_jogo:portalTreinoCache.game?.jogo_categoria||null,preenchido_em:new Date().toISOString()};
  if(await salvarRespostaDiariaPortal('pos_jogo',valor)){
    if(msg)msg.textContent='Pós-Jogo salvo com sucesso.';
    atualizarBotoesQuestionariosPortal();
    setTimeout(fecharModalDiario,650);
  }
}

/* Atletas Extras — fonte única Supabase, compartilhada pelo sistema e portal SITE. */
/* Atletas Extras — fonte única Supabase, compartilhada pelo sistema e portal SITE. */
function criarRegistroAtletasExtras(cliente){
 const categorias={sub15:{label:'Sub 15',anos:['2012','2013']},sub13:{label:'Sub 13',anos:['2014']},sub12:{label:'Sub 12',anos:['2015','2016','2017']}};
 const modulos={trabalho:'Trabalho Diário',planejamento:'Planejamento Semanal',psr:'PSR',pse:'PSE',avd:'Avaliação Diária',fisico:'Relatório Físico',monitoramento:'Monitoramento',calendario:'Calendário (liberação do Portal)',testes:'Testes Físicos'};
 const estado={rows:[],map:new Map(),ready:false,error:'',loadedAt:0,promise:null};
 const listeners=new Set();
 function nome(v){return String(v||'').trim().replace(/\s+/g,' ').toLowerCase();}
 function data(v){
  if(v instanceof Date && !isNaN(v)) return v.toISOString().slice(0,10);
  const s=String(v||'').trim();let m=s.match(/^(\d{4})-(\d{2})-(\d{2})/);if(m)return m[1]+'-'+m[2]+'-'+m[3];
  m=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);if(m)return m[3]+'-'+m[2].padStart(2,'0')+'-'+m[1].padStart(2,'0');
  const n=Number(s);if(s && Number.isFinite(n)&&n>1000&&n<60000)return new Date(Math.floor(n-25569)*86400000).toISOString().slice(0,10);
  return '';
 }
 function identidade(v){const a=v&&v.id&&typeof v.id==='object'?v.id:(v||{});return {nomeCompleto:a.nomeCompleto||a.nome_completo||'',nascimento:a.nascimento||a.data_nascimento||'',ano:String(a.ano||''),apelido:a.apelido||''};}
 function key(v){const a=identidade(v),n=nome(a.nomeCompleto),d=data(a.nascimento);return n&&d?n+'||'+d:'';}
 function categoriaAno(ano){return portalCategoriaAno2027(ano);}
 function origem(v){return categoriaAno(identidade(v).ano);}
 function vinculo(v){return estado.map.get(key(v))||null;}
 function ano(v,modulo){if(!estado.ready)return '';const r=vinculo(v);return r&&r[modulo]===true?String(r.ano_destino):identidade(v).ano;}
 function categoria(v,modulo){return categoriaAno(ano(v,modulo));}
 function extras(cat,modulo){if(!estado.ready)return [];return estado.rows.filter(r=>categoriaAno(r.ano_destino)===cat&&r[modulo]===true);}
 function anos(v,lista,modulo){return estado.ready&&lista.map(String).includes(ano(v,modulo));}
 function fotos(v,lista){const orig=identidade(v).ano,r=vinculo(v);return lista.map(String).includes(orig)||!!(estado.ready&&r&&lista.map(String).includes(String(r.ano_destino)));}
 function emit(changed){listeners.forEach(fn=>{try{fn(changed);}catch(e){console.warn('Atualização de extras:',e);}});}
 async function load(force=false){
  if(estado.promise)return estado.promise;
  if(!force&&estado.ready&&Date.now()-estado.loadedAt<20000)return estado.rows;
  estado.promise=(async()=>{
   try{
    let rows=[];const page=500;
    for(let from=0;;from+=page){
     const {data:result,error}=await cliente.from('atletas_extras_anos').select('*').order('atleta_key').range(from,from+page-1);
     if(error)throw error;
     rows.push(...(result||[]));if(!result||result.length<page)break;
    }
    const changed=!estado.ready||JSON.stringify(rows)!==JSON.stringify(estado.rows);
    estado.rows=rows;estado.map=new Map(rows.map(r=>[r.atleta_key,r]));estado.ready=true;estado.error='';estado.loadedAt=Date.now();emit(changed);return rows;
   }catch(e){estado.error='Não foi possível sincronizar Atletas Extras. Verifique a conexão e a instalação do SQL.';emit(false);throw e;}
   finally{estado.promise=null;}
  })();return estado.promise;
 }
 let started=false;
 function start(){
  if(started)return;started=true;
  load().catch(e=>console.warn(estado.error,e));
  if(cliente.channel){cliente.channel('atletas-extras-anos-v2').on('postgres_changes',{event:'*',schema:'public',table:'atletas_extras_anos'},()=>load(true).catch(()=>{})).subscribe();}
  setInterval(()=>{if(!document.hidden)load(true).catch(()=>{});},30000);
  window.addEventListener('focus',()=>load(true).catch(()=>{}));
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)load(true).catch(()=>{});});
 }
 return {estado,categorias,modulos,nome,data,key,identidade,origem,vinculo,ano,categoriaAno,categoria,extras,anos,fotos,load,start,onChange:fn=>listeners.add(fn)};
}


function aePortalRow(r){return {nomeCompleto:nomeCompleto(r),nascimento:nascimento(r),ano:anoAtleta(r),apelido:apelido(r)};}
function aePortalId(){return atletaLogado?.row?aePortalRow(atletaLogado.row):{nomeCompleto:atletaLogado?.nomeCompleto||'',nascimento:atletaLogado?.nascimento||'',ano:''};}
function aePortalStatus(text){let b=document.getElementById('ae-portal-status');if(!b){b=document.createElement('div');b.id='ae-portal-status';b.setAttribute('role','status');document.body.prepend(b);}b.textContent=text||'';b.hidden=!text;}
function aePortalBoot(){AE.onChange(changed=>{aePortalStatus(AE.estado.error);if(changed&&atletaLogado){portalTreinoCache={loaded:false,ok:false};mostrarFicha(atletaLogado.row);}});AE.start();}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',aePortalBoot);else setTimeout(aePortalBoot,0);

let portalCalendarioPendente=null;
let portalCalendarioVersao=0;
function portalCalendarioStatus(text){let b=document.getElementById('portal-calendario-status');if(!b){b=document.createElement('div');b.id='portal-calendario-status';b.setAttribute('role','status');document.body.prepend(b);}b.textContent=text||'';b.hidden=!text;}
function portalFormatarHoraJogo(v){return String(v||'').slice(0,5);}
function portalMensagemIndisponivel(tipo){
 if(['pre_jogo','pos_jogo'].includes(tipo)){
  if(atletaLogado?.coordenacao)return 'Questionário liberado para coordenação.';
  const jogo=portalTreinoCache.game||portalJogoStatusPadrao();
  if(jogo.erro)return 'Não foi possível verificar a convocação deste jogo. Tente novamente mais tarde.';
  if(!jogo.jogo_liberado)return 'Pré-Jogo e Pós-Jogo não estão liberados no calendário.';
  if(!jogo.convocacao_importada)return 'A convocação deste jogo ainda não foi importada.';
  if(!jogo.convocado)return 'Questionário disponível apenas para atletas convocados.';
  const ini=tipo==='pre_jogo'?jogo.pre_jogo_abre:jogo.pos_jogo_abre;
  const fim=tipo==='pre_jogo'?jogo.pre_jogo_fecha:jogo.pos_jogo_fecha;
  return tipo.toUpperCase()+' liberado das '+portalFormatarHoraJogo(ini)+' às '+portalFormatarHoraJogo(fim)+'.';
 }
 if(!portalTreinoCache.loaded||!portalTreinoCache.ok)return 'Não foi possível confirmar a liberação. Verifique a conexão e tente novamente.';
 const jogo=portalTreinoCache.game||portalJogoStatusPadrao();
 if(jogo.erro&&tipo==='pse')return 'Não foi possível consultar a configuração do jogo/convocação. O PSE fica bloqueado até a verificação ser concluída.';
 const horario=portalHorarioTexto(tipo);
 if(jogo.jogo_liberado&&tipo==='psr'){
  if(!jogo.convocacao_importada||!jogo.convocado)return 'Em dia de jogo, o PSR para não convocados/convocação pendente segue o horário normal: '+horario+'.';
  return 'Para convocados, o PSR segue a janela Pré-Jogo: '+portalFormatarHoraJogo(jogo.pre_jogo_abre)+' às '+portalFormatarHoraJogo(jogo.pre_jogo_fecha)+'.';
 }
 if(jogo.jogo_liberado&&tipo==='pse'){
  if(!jogo.convocacao_importada)return 'PSE aguarda a importação da convocação deste jogo.';
  if(jogo.convocado)return 'Para convocados, o PSE segue a janela Pós-Jogo: '+portalFormatarHoraJogo(jogo.pos_jogo_abre)+' às '+portalFormatarHoraJogo(jogo.pos_jogo_fecha)+'.';
  if(!jogo.treino_nao_convocados)return 'PSE não liberado para não convocados: não foi marcado treino. O PSR continua no horário normal.';
  return 'Para não convocados com treino, o PSE segue o horário normal: '+horario+'.';
 }
 if(!portalTreinoCache[tipo])return tipo.toUpperCase()+' não está liberado para sua categoria nesta data.';
 return tipo.toUpperCase()+' disponível das '+horario+', nas datas liberadas no calendário.';
}
function portalCalendarioIniciar(){
 const atualizar=()=>{if(atletaLogado&&!document.hidden)atualizarBotoesQuestionariosPortal().catch(e=>console.warn(e));};
 const recarregar=()=>{portalCalendarioVersao++;portalCalendarioPendente=null;portalTreinoCache.loaded=false;portalJogoCache={key:'',loadedAt:0,config:null,promise:null};atualizar();};
 if(sb.channel){
  sb.channel('calendario-psr-pse-v3')
   .on('postgres_changes',{event:'*',schema:'public',table:'dias_treino_excecao'},recarregar)
   .on('postgres_changes',{event:'*',schema:'public',table:'portal_jogos_calendario'},recarregar)
   .subscribe();
 }
 setInterval(atualizar,30000);window.addEventListener('focus',atualizar);document.addEventListener('visibilitychange',atualizar);
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',portalCalendarioIniciar);else setTimeout(portalCalendarioIniciar,0);