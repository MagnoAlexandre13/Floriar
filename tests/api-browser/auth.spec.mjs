import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('cadastro avisa quando o endereço responde com outra API', async ({page}) => {
  let sent = false;
  await page.route('**/api/health', route => route.fulfill({json: {status: 'ok'}}));
  await page.route('**/api/auth/cadastro', route => { sent = true; return route.abort(); });
  await page.goto('/conta.html');
  await page.locator('#register-name').fill('Conta de teste');
  await page.locator('#register-email').fill('teste@example.com');
  await page.locator('#register-password').fill('senha-apenas-de-teste');
  await page.locator('#confirm-password').fill('senha-apenas-de-teste');
  await page.getByRole('button', {name: 'Criar conta', exact: true}).click();
  await expect(page.locator('#auth-notice')).toContainText('A API da floricultura não está disponível');
  expect(sent).toBe(false);
});

test('login também funciona no frontend Node com proxy da API',async({page})=>{
  await page.goto('http://127.0.0.1:4174/conta.html');
  await expect(page.locator('#auth-forms')).toBeVisible();
  await page.locator('#login-email').fill('admin-browser@example.com');
  await page.locator('#login-password').fill('senha-browser-apenas-testes');
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await expect(page.locator('#account-panel')).toBeVisible();
  await page.getByRole('link',{name:'Meus pedidos',exact:true}).click();
  await expect(page.getByRole('heading',{name:'Meus pedidos'})).toBeVisible();
  await expect(page.locator('#orders-notice')).toHaveText('Você ainda não tem pedidos confirmados.');
  await page.getByRole('link',{name:'Minha conta'}).click();
  await page.getByRole('link',{name:'Fazer pedido'}).click();
  await expect(page.locator('#session-name')).toContainText('Administrador');
  await page.getByRole('button',{name:'Sair da conta'}).click();
  await expect(page.locator('#order-workspace')).toBeHidden();
  expect((await page.request.get('http://127.0.0.1:4174/api/pedidos')).status()).toBe(401);
});

test('cadastro, sessão persistente, pedidos e logout no navegador',async({page})=>{
  const errors=[];page.on('pageerror',error=>errors.push(error.message));
  await page.goto('/cliente');
  await expect(page.locator('#order-workspace')).toBeHidden();
  await page.getByRole('link',{name:'Entrar ou criar conta'}).click();
  await expect(page.locator('#auth-forms')).toBeVisible();
  await page.locator('#register-name').fill('Ana das Flores');
  const email=`ana-${Date.now()}@example.com`;
  await page.locator('#register-email').fill(email);
  await page.locator('#register-password').fill('minha-senha-de-flores');
  await page.locator('#confirm-password').fill('minha-senha-de-flores');
  await page.getByRole('button',{name:'Criar conta',exact:true}).click();
  await expect(page.locator('#account-panel')).toBeVisible();
  await expect(page.locator('#account-name')).toHaveText('Ana das Flores');
  expect(await page.evaluate(()=>document.cookie.includes('petal_session'))).toBe(false);
  await page.reload();
  await expect(page.locator('#account-panel')).toBeVisible();
  await page.getByRole('link',{name:'Fazer pedido'}).click();
  await expect(page.locator('#order-workspace')).toBeVisible();
  await expect(page.locator('#status option')).toHaveCount(1);
  await page.locator('#description').fill('Um buquê leve e alegre com flores da estação.');
  await page.getByRole('button',{name:'Criar pedido demonstrativo'}).click();
  await expect(page.locator('#notice')).toContainText('Pedido demonstrativo criado.');
  await page.getByRole('button',{name:'Atualizar estado'}).click();
  await expect(page.locator('#result')).toContainText('"status": "cancelado"');
  await page.getByRole('button',{name:'Sair da conta'}).click();
  await expect(page.locator('#order-workspace')).toBeHidden();
  expect((await page.request.get('/api/pedidos')).status()).toBe(401);
  await page.goto('/conta.html');
  await expect(page.locator('#auth-forms')).toBeVisible();
  await page.locator('#login-email').fill(email);
  await page.locator('#login-password').fill('incorreta');
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await expect(page.locator('#auth-notice')).toContainText('E-mail ou senha incorretos.');
  await page.locator('#login-password').fill('minha-senha-de-flores');
  await page.getByRole('button',{name:'Entrar',exact:true}).click();
  await expect(page.locator('#account-panel')).toBeVisible();
  expect(errors).toEqual([]);
});

test('Meus pedidos exibe apenas pedidos confirmados do titular, mesmo para administradores', async ({page, playwright}) => {
  const admin = await page.request.post('/api/auth/login', {data: {
    email: 'admin-browser@example.com', password: 'senha-browser-apenas-testes',
  }});
  expect(admin.ok()).toBe(true);
  const adminToken = (await admin.json()).csrf_token;
  const other = await playwright.request.newContext({baseURL: 'http://127.0.0.1:8001'});
  try {
    const signup = await other.post('/api/auth/cadastro', {data: {
      name: 'Outra conta', email: 'historico-outra@example.com', password: 'outra-senha-de-teste',
    }});
    expect(signup.ok()).toBe(true);
    const otherToken = (await signup.json()).csrf_token;
    const dates = await (await page.request.get('/api/produtos/sunday-morning/datas')).json();
    const data = {items: [{product: 'sunday-morning', zip: '97201', date: dates.find(date => date.available).date}]};
    async function create(client, token) {
      const response = await client.post('/api/pedidos', {data, headers: {'X-CSRF-Token': token}});
      expect(response.status()).toBe(201);
      return (await response.json()).id;
    }
    async function setStatus(id, status) {
      const response = await page.request.patch(`/api/pedidos/${id}/status`, {
        data: {status}, headers: {'X-CSRF-Token': adminToken},
      });
      expect(response.ok()).toBe(true);
    }
    const pending = await create(page.request, adminToken);
    const cancelled = await create(page.request, adminToken);
    const confirmed = await create(page.request, adminToken);
    const someoneElses = await create(other, otherToken);
    await setStatus(confirmed, 'em_preparacao');
    await setStatus(cancelled, 'cancelado');
    await setStatus(someoneElses, 'em_preparacao');

    await page.goto('/conta.html');
    await page.getByRole('link', {name: 'Meus pedidos', exact: true}).click();
    const cards = page.locator('#orders-list section');
    await expect(cards).toHaveCount(1);
    await expect(cards).toContainText(confirmed);
    await expect(cards).toContainText('Em preparação');
    for (const id of [pending, cancelled, someoneElses]) {
      await expect(page.getByText(id, {exact: false})).toHaveCount(0);
    }
    await expect(page.locator('#order-workspace')).toHaveCount(0);
  } finally {
    await other.dispose();
  }
});

test('finaliza o carrinho sem descrição, preserva os itens no login e evita pedido duplicado', async ({page}) => {
  const review = page.getByRole('button', {name: 'Revisar carrinho demonstrativo'});
  const checkout = page.getByRole('button', {name: 'Concluir compra'});
  await page.goto('/#bouquet/sunday-morning');
  await page.locator('#delivery-zip').fill('97201');
  await page.getByRole('button', {name: 'Consultar ZIP', exact: true}).click();
  const date = page.locator('#delivery-date');
  await date.selectOption(await date.locator('option:not([disabled]):not([value=""])').first().getAttribute('value'));
  await expect(page.locator('#bouquet-description')).toHaveValue('');
  await page.locator('#add-to-bag').click();
  await review.click();
  await checkout.click();
  await page.getByRole('link', {name: 'Entrar para concluir'}).click();
  await page.locator('#register-name').fill('Cliente do carrinho');
  await page.locator('#register-email').fill('checkout@example.com');
  await page.locator('#register-password').fill('senha-apenas-de-teste');
  await page.locator('#confirm-password').fill('senha-apenas-de-teste');
  await page.getByRole('button', {name: 'Criar conta', exact: true}).click();
  await page.getByRole('link', {name: 'Voltar ao carrinho'}).click();
  await expect(page.locator('#bag-dialog .bag-item')).toHaveCount(1);
  await review.click();

  let firstId;
  await page.route('**/api/pedidos/checkout', async route => {
    const response = await route.fetch();
    expect(response.status()).toBe(201);
    firstId = (await response.json()).id;
    await route.abort();
  }, {times: 1});
  await checkout.click();
  await expect(page.locator('#checkout-notice')).toContainText('Não foi possível acessar a API');
  await page.reload();
  await review.click();
  await checkout.click();
  await expect(page.getByRole('heading', {name: 'Pedido confirmado'})).toBeVisible();
  await expect(page.locator('.order-number')).toContainText(firstId);
  await expect(page.locator('.bag-count')).toHaveText('0');
  const orders = await (await page.request.get('/api/pedidos')).json();
  expect(orders.total).toBe(1);
  expect(orders.items[0]).toMatchObject({id: firstId, status: 'em_preparacao', items: [{description: ''}]});
  await page.getByRole('link', {name: 'Meus pedidos', exact: true}).click();
  await expect(page.locator('#orders-list section')).toHaveCount(1);
  await expect(page.locator('#orders-list')).toContainText(firstId);
  await expect(page.locator('#orders-list')).toContainText('Em preparação');
});

test('tela de conta é acessível e funciona em tela estreita',async({page})=>{
  await page.goto('/conta.html');
  await expect(page.locator('#auth-forms')).toBeVisible();
  const audit=await new AxeBuilder({page}).withTags(['wcag2a','wcag2aa','wcag21aa','wcag22aa']).analyze();
  expect(audit.violations.map(item=>item.id)).toEqual([]);
  for(const width of [320,390,768,1440]){
    await page.setViewportSize({width,height:900});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }
});
