import { NextResponse } from 'next/server';

const ALLOWED_ORIGINS = [
  'https://dashboard.dulichhatinh.online',
  'https://dulichhatinh.online',
  'https://www.dulichhatinh.online',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://localhost:3001',
];

const CORS_HEADERS = {
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,PATCH,OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Requested-With',
  'Access-Control-Allow-Credentials': 'true',
  'Access-Control-Max-Age': '86400',
};

export function getAllowedOrigin(request: Request): string | null {
  const origin = request.headers.get('origin') ?? '';
  return ALLOWED_ORIGINS.includes(origin) ? origin : null;
}

/** Thêm CORS headers vào response đã có */
export function withCors(response: NextResponse, request: Request): NextResponse {
  const origin = getAllowedOrigin(request);
  if (origin) {
    response.headers.set('Access-Control-Allow-Origin', origin);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => response.headers.set(k, v));
  }
  return response;
}

/** Trả response 204 cho OPTIONS preflight */
export function handleOptions(request: Request): NextResponse {
  const origin = getAllowedOrigin(request);
  const response = new NextResponse(null, { status: 204 });
  if (origin) {
    response.headers.set('Access-Control-Allow-Origin', origin);
    Object.entries(CORS_HEADERS).forEach(([k, v]) => response.headers.set(k, v));
  }
  return response;
}
