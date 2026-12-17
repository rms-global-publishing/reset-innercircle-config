export default async (request) => {
  const headers = { 'cache-control': 'no-store', 'content-type': 'text/plain; charset=utf-8' };
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response('Method Not Allowed', { status: 405, headers: { ...headers, allow: 'GET, HEAD' } });
  }
  return new Response(request.method === 'HEAD' ? null : 'This Reset Society contribution page has been retired.', {
    status: 410, headers
  });
};
