import { NextRequest, NextResponse } from "next/server";
import { getAdminAccess } from "../../../../lib/admin-auth";



export async function POST(request: NextRequest) {
  try {
    if (!process.env.LIVEXA_ADMIN_ORIGIN || request.headers.get("origin") !== process.env.LIVEXA_ADMIN_ORIGIN) {
      return NextResponse.json(
        { error: "Invalid request origin" },
        { status: 403 }
      );
    }

    const access = await getAdminAccess();
    if (access.status !== "ok") {
      return NextResponse.json(
        { error: "Admin authentication and MFA required" },
        { status: access.status === "unauthorized" ? 401 : 403,
          headers: { "Cache-Control": "private, no-store" } }
      );
    }
    const { supabase } = access;

    const body = await request.json();
    const giftId = body?.gift_id;

    if (
      typeof giftId !== "string" ||
      !/^[a-z0-9][a-z0-9-]{2,79}$/.test(giftId)
    ) {
      return NextResponse.json(
        { error: "Invalid gift ID" },
        { status: 400 }
      );
    }

    const { data, error } = await supabase.rpc(
      "admin_register_gift_assets",
      { p_gift_id: giftId }
    );

    if (error || !data?.success) {
      console.error("[GiftAssetRegistration]", error?.message);

      return NextResponse.json(
        { error: "Asset registration failed" },
        { status: error?.code === "42501" ? 403 : 400 }
      );
    }

    return NextResponse.json(data);

  } catch (error) {
    console.error("[GiftAssetRegistration]", error);

    return NextResponse.json(
      { error: "Unable to register gift assets" },
      { status: 400 }
    );
  }
}
