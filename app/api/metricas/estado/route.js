import { availability } from '@/portfolio-ab/servicos/server.mjs';
export const dynamic = 'force-dynamic';
export async function GET() { return availability(); }
