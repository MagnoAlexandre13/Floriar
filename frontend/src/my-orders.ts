import {ApiError, request} from './auth-api.js';

const labels = {
  em_preparacao: 'Em preparação',
  enviado: 'Enviado',
  entregue: 'Entregue',
};

interface ConfirmedOrder {
  id: string;
  status: keyof typeof labels;
  currency: string;
  total_cents: number;
  created_at: string;
  items: {product_name: string; quantity: number}[];
}

interface OrderPage {
  items: ConfirmedOrder[];
  total: number;
}

const list = document.querySelector<HTMLElement>('#orders-list');
const notice = document.querySelector<HTMLElement>('#orders-notice');
const login = document.querySelector<HTMLAnchorElement>('#orders-login');
const more = document.querySelector<HTMLButtonElement>('#more-orders');
const dateFormat = new Intl.DateTimeFormat('pt-BR', {dateStyle: 'medium'});
let offset = 0;

function orderCard(order: ConfirmedOrder): HTMLElement {
  const card = document.createElement('section');
  const title = document.createElement('h2');
  title.textContent = `Pedido de ${dateFormat.format(new Date(order.created_at))}`;
  const status = document.createElement('p');
  status.textContent = labels[order.status];
  const items = document.createElement('ul');
  for (const item of order.items) {
    const row = document.createElement('li');
    row.textContent = `${item.quantity} × ${item.product_name}`;
    items.append(row);
  }
  const total = document.createElement('p');
  const amount = new Intl.NumberFormat('pt-BR', {style: 'currency', currency: order.currency});
  total.textContent = `Total: ${amount.format(order.total_cents / 100)}`;
  const reference = document.createElement('p');
  reference.className = 'hint order-reference';
  reference.textContent = `Número do pedido: ${order.id}`;
  card.append(title, status, items, total, reference);
  return card;
}

async function loadOrders() {
  more.disabled = true;
  notice.textContent = 'Carregando seus pedidos…';
  try {
    const page = await request<OrderPage>(`/api/pedidos/meus?offset=${offset}`);
    list.append(...page.items.map(orderCard));
    offset += page.items.length;
    more.hidden = page.items.length === 0 || offset >= page.total;
    more.textContent = 'Carregar mais pedidos';
    notice.textContent = offset === 0
      ? 'Você ainda não tem pedidos confirmados.'
      : `${offset} de ${page.total} pedidos confirmados exibidos.`;
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      list.replaceChildren();
      more.hidden = true;
      login.hidden = false;
      notice.textContent = 'Entre na sua conta para ver seus pedidos.';
    } else {
      more.hidden = false;
      more.textContent = 'Tentar novamente';
      notice.textContent = 'Não foi possível carregar seus pedidos.';
    }
  } finally {
    more.disabled = false;
  }
}

more.addEventListener('click', loadOrders);
await loadOrders();
