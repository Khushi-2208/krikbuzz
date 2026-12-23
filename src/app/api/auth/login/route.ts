import { authenticate } from "@/lib/auth";
export async function POST(request: Request) {
  return authenticate(request, false);
}
