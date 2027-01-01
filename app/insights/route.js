import { report } from '@/portfolio-ab/servicos/server.mjs';
export const dynamic = 'force-dynamic';
export async function GET(request) { return report(request,true); }
