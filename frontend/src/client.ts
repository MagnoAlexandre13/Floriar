import {getSession, request as apiRequest, type Session} from './auth-api.js';
const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector);
const currency = (cents: number) => new Intl.NumberFormat('pt-BR', {style: 'currency', currency: 'USD'}).format(cents / 100);
const notice = (text: string) => { $('#notice').textContent = text; };
interface Product {
  id: string;
  name: string;
  price_cents: number;
  colors: (keyof typeof colorLabels)[];
}
interface DeliveryDate {
  date: string;
  reason: string | null;
  available: boolean;
}
interface Order {
  id: string;
  total_cents: number;
}

let datesController: AbortController;
let activeUser: Session['user'] | null = null;
let productsById = new Map<string, Product>();
const colorLabels = {original:'Paleta da foto',yellow:'Amarelo',pink:'Rosa',white:'Branco',red:'Vermelho',lilac:'Lilás'};

async function request<T>(path: string, method = 'GET', body?: object, signal?: AbortSignal) {
  try { return await apiRequest<T>(path, method, body, signal); }
  catch(error) { if(error.status===401) renderAuth(null); throw error; }
}

function renderAuth(session: Session | null) {
  activeUser=session?.user || null;
  $('#order-workspace').hidden=!activeUser;
  $('#login-link').hidden=!!activeUser;
  $<HTMLButtonElement>('#client-logout').hidden=!activeUser;
  $('#session-name').textContent=activeUser?`Conectado como ${activeUser.name}${activeUser.role==='admin'?' · Administrador':''}`:'Entre na sua conta para criar e acompanhar pedidos.';
  if(!activeUser) {$('#result').textContent='As respostas da API aparecerão aqui.';$<HTMLInputElement>('#order-id').value='';}
  const choices=activeUser?.role==='admin'?[['em_preparacao','Em preparação'],['enviado','Enviado'],['entregue','Entregue'],['cancelado','Cancelado']]:[['cancelado','Cancelar meu pedido']];
  $<HTMLSelectElement>('#status').replaceChildren(...choices.map(([value,label])=>new Option(label,value)));
}

$<HTMLButtonElement>('#client-logout').addEventListener('click',async()=>{
  $<HTMLButtonElement>('#client-logout').disabled=true;
  try {await request('/api/auth/logout','POST');renderAuth(null);notice('Você saiu da sua conta.');}
  catch(error){notice(error.message);}
  finally{$<HTMLButtonElement>('#client-logout').disabled=false;}
});

function show(data: Order | {items: Order[]}) {
  $('#result').textContent = JSON.stringify(data, null, 2);
  if ('id' in data) $<HTMLInputElement>('#order-id').value = data.id;
}

async function loadDates() {
  datesController?.abort();
  datesController = new AbortController();
  $<HTMLSelectElement>('#date').disabled = true;
  $<HTMLButtonElement>('#create').disabled = true;
  $<HTMLSelectElement>('#date').replaceChildren();
  const product = productsById.get($<HTMLSelectElement>('#product').value);
  $<HTMLSelectElement>('#color').replaceChildren(...product.colors.map(color => new Option(colorLabels[color], color)));
  $<HTMLSelectElement>('#color').disabled = false;
  try {
    const dates = await request<DeliveryDate[]>(`/api/produtos/${encodeURIComponent($<HTMLSelectElement>('#product').value)}/datas`, 'GET', undefined, datesController.signal);
    for (const date of dates) {
      const option = new Option(`${date.date}${date.reason ? ` — ${date.reason}` : ''}`, date.date);
      option.disabled = !date.available;
      $<HTMLSelectElement>('#date').add(option);
    }
    $<HTMLSelectElement>('#date').value = dates.find(date => date.available)?.date || '';
    $<HTMLSelectElement>('#date').disabled = false;
    $<HTMLButtonElement>('#create').disabled = !$<HTMLSelectElement>('#date').value;
    notice('Catálogo e datas consultados na API.');
  } catch (error) {
    if (error.name !== 'AbortError') notice(`Não foi possível consultar as datas: ${error.message}`);
  }
}

$<HTMLSelectElement>('#product').addEventListener('change', loadDates);
$('#order-form').addEventListener('submit', async event => {
  event.preventDefault();
  if ($<HTMLButtonElement>('#create').disabled) return;
  $<HTMLButtonElement>('#create').disabled = true;
  const form = new FormData(event.currentTarget as HTMLFormElement);
  const item = {...Object.fromEntries(form), quantity: Number(form.get('quantity')), vase: form.has('vase')};
  try {
    const order = await request<Order>('/api/pedidos', 'POST', {items: [item]});
    show(order);
    notice(`Pedido demonstrativo criado. Total: ${currency(order.total_cents)}. Guarde o identificador para consultar depois.`);
  } catch (error) {
    notice(`Não foi possível criar o pedido: ${error.message}`);
  } finally {
    $<HTMLButtonElement>('#create').disabled = false;
  }
});

$('#lookup-form').addEventListener('submit', async event => {
  event.preventDefault();
  try {
    show(await request<Order>(`/api/pedidos/${encodeURIComponent($<HTMLInputElement>('#order-id').value.trim())}`));
    notice('Pedido consultado na API.');
  } catch (error) { notice(error.message); }
});

$('#status-form').addEventListener('submit', async event => {
  event.preventDefault();
  const id = $<HTMLInputElement>('#order-id').value.trim();
  if (!id) { notice('Informe ou crie um pedido primeiro.'); return; }
  const button = (event.currentTarget as HTMLFormElement).querySelector('button');
  button.disabled = true;
  try {
    show(await request<Order>(`/api/pedidos/${encodeURIComponent(id)}/status`, 'PATCH', {status: $<HTMLSelectElement>('#status').value}));
    notice('Estado atualizado na API.');
  } catch (error) { notice(error.message); }
  finally { button.disabled = false; }
});

$('#list').addEventListener('click', async () => {
  try { show(await request<{items: Order[]}>('/api/pedidos?limit=10')); notice('Últimos pedidos consultados na API.'); }
  catch (error) { notice(error.message); }
});

try {
  renderAuth(await getSession());
  const products = await request<Product[]>('/api/produtos');
  productsById = new Map(products.map(product => [product.id, product]));
  for (const product of products) $<HTMLSelectElement>('#product').add(new Option(`${product.name} — a partir de ${currency(product.price_cents)}`, product.id));
  if (!products.length) throw new Error('O catálogo está vazio.');
  $<HTMLSelectElement>('#product').disabled = false;
  await loadDates();
  if(!activeUser)notice('Entre na sua conta para continuar. O catálogo da loja é público.');
} catch (error) { notice(`API indisponível: ${error.message}. Recarregue a página para tentar novamente.`); }
