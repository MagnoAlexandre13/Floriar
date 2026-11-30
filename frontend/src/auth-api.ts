// O identificador da sessão permanece apenas no cookie HttpOnly.
export interface Session {
  user: {id: string; name: string; email: string; created_at: string; role: 'customer' | 'admin'};
  csrf_token: string;
}

let activeSession: Session | null = null;
const unavailableMessage = 'A API da floricultura não está disponível neste endereço. No computador onde o projeto está rodando, inicie o backend e abra http://127.0.0.1:8000/conta.html.';

export class ApiError extends Error {
  constructor(message: string, public readonly status: number, public readonly code?: string) { super(message); }
}

async function checkAccountService(signal?: AbortSignal) {
  let response;
  try {
    response = await fetch('/api/health', {signal, cache: 'no-store', redirect: 'error'});
  } catch (error) {
    if (error.name === 'AbortError') throw error;
  }
  if (!response?.ok || response.headers.get('X-Petal-Service') !== 'petal-and-stem') {
    throw new ApiError(unavailableMessage, 503, 'api_unavailable');
  }
}

export async function request<T>(path: string, method = 'GET', body?: object, signal?: AbortSignal,
                                idempotencyKey?: string): Promise<T> {
  const write = !['GET', 'HEAD'].includes(method);
  const publicAuth = ['/api/auth/login', '/api/auth/cadastro'].includes(path);
  if (publicAuth) await checkAccountService(signal);
  if (write && !publicAuth && !activeSession) await getSession();
  const headers: Record<string, string> = body ? {'Content-Type': 'application/json'} : {};
  if (idempotencyKey) headers['Idempotency-Key'] = idempotencyKey;
  if (write && !publicAuth && activeSession) headers['X-CSRF-Token'] = activeSession.csrf_token;
  let response;
  try {
    response = await fetch(path, {method, signal, credentials: 'include', headers,
      body: body ? JSON.stringify(body) : undefined});
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError('Não foi possível acessar a API. Confira se o backend está em execução.', 503, 'api_unavailable');
  }
  if (response.status === 204) { if (path === '/api/auth/logout') activeSession = null; return null; }
  if (path.startsWith('/api/auth/') && [404, 405, 503].includes(response.status)) {
    throw new ApiError(unavailableMessage, 503, 'api_unavailable');
  }
  let data: T & Partial<Session> & {error?: {details?: {message: string}[]; message?: string; code?: string}};
  try { data = await response.json(); }
  catch { throw new ApiError('API indisponível. Inicie o backend Python e recarregue a página.', 503, 'api_unavailable'); }
  if (!response.ok) {
    if (response.status === 401) activeSession = null;
    const details = data.error?.details?.map(item => item.message).join(' ');
    throw new ApiError(details || data.error?.message || `Erro HTTP ${response.status}`, response.status, data.error?.code);
  }
  if (data.user && data.csrf_token) activeSession = {user: data.user, csrf_token: data.csrf_token};
  return data;
}

export async function getSession() {
  try { return await request<Session>('/api/auth/me'); }
  catch (error) { if (error.status === 401) return null; throw error; }
}
