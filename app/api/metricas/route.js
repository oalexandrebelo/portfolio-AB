import { collect, report } from '@/portfolio-ab/servicos/server.mjs';
export const dynamic = 'force-dynamic';
export async function POST(request) { return collect(request); }
export async function GET(request) { return report(request,false); }
