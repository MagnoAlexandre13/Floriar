import {getSession, request, type Session} from './auth-api.js';
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector);
const notice = (message: string, error=false) => { $('#auth-notice').textContent=message; $('#auth-notice').dataset.error=String(error); };
const next = new URLSearchParams(location.search).get('next');
const continueLink = $<HTMLAnchorElement>('#continue');
if (next === '/' || next === '/#carrinho' || (next?.startsWith('/#bouquet/') && !next.includes('\\'))) {
  continueLink.href = next;
  continueLink.textContent = next === '/#carrinho' ? 'Voltar ao carrinho' : 'Voltar à loja';
}

function render(session: Session | null) {
  $('#auth-forms').hidden=!!session; $('#account-panel').hidden=!session;
  if(session) {
    $('#account-name').textContent=session.user.name;
    $('#account-email').textContent=session.user.email;
    $('#account-role').textContent=session.user.role==='admin'?'Conta de administrador':'Conta de cliente';
  }
}

for(const [selector,endpoint] of [['#login-form','login'],['#register-form','cadastro']]) {
  $(selector).addEventListener('submit',async event=>{
    event.preventDefault();
    if(endpoint==='cadastro' && $<HTMLInputElement>('#register-password').value!==$<HTMLInputElement>('#confirm-password').value) {
      notice('As senhas não conferem.',true); $<HTMLInputElement>('#confirm-password').focus(); return;
    }
    const button=(event.currentTarget as HTMLFormElement).querySelector('button');button.disabled=true;
    const payload=Object.fromEntries(new FormData(event.currentTarget as HTMLFormElement));
    try {
      const session=await request<Session>(`/api/auth/${endpoint}`,'POST',payload);
      $<HTMLFormElement>('#login-form').reset();$<HTMLFormElement>('#register-form').reset();render(session);
      notice(endpoint==='cadastro'?'Conta criada. Você já está conectado.':'Você entrou na sua conta.');
      (next === '/cliente' || continueLink.pathname !== '/cliente' ? continueLink : $('#my-orders')).focus();
    } catch(error) { notice(error.message,true); }
    finally {button.disabled=false;}
  });
}

$<HTMLButtonElement>('#logout').addEventListener('click',async()=>{
  $<HTMLButtonElement>('#logout').disabled=true;
  try {await request('/api/auth/logout','POST');render(null);notice('Você saiu da sua conta.');$('#login-email').focus();}
  catch(error){notice(error.message,true);}
  finally{$<HTMLButtonElement>('#logout').disabled=false;}
});

try{const session=await getSession();render(session);notice(session?'Sua sessão está ativa.':'Escolha entrar ou criar uma conta.');}
catch(error){render(null);notice(error.message,true);}
