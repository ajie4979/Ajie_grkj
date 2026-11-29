import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { requireAdmin } from "@/app/lib/auth";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ visitorId: string }> }
) {
  try {
    await requireAdmin(request);
    const { visitorId } = await params;
    const id = Number(visitorId);
    if (isNaN(id)) {
      return NextResponse.json({ code: 1, message: "无效的访客 ID" }, { status: 400 });
    }
    await prisma.visitor.delete({ where: { id } });
    return NextResponse.json({ code: 0, message: "success" });
  } catch (err: any) {
    const msg = err?.message || "删除失败";
    const status = msg === "未登录" || msg.includes("权限") ? 403 : 500;
    return NextResponse.json({ code: 1, message: msg }, { status });
  }
}
