// Não encaminhar a requisição ao código do editor, à autenticação ou ao banco.
export const dynamic = 'force-dynamic';
function unavailable() {
  return new Response(null, {
    status: 404,
    headers: {
      'Cache-Control': 'private, no-store',
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
    },
  });
}
export {
  unavailable as GET, unavailable as HEAD, unavailable as POST,
  unavailable as PUT, unavailable as PATCH, unavailable as DELETE,
  unavailable as OPTIONS,
};
