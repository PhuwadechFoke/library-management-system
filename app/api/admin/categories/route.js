import db from "@/lib/db";
import { NextResponse } from "next/server";
import { normalizeCopyCodePrefix } from "@/lib/bookCopyFormat.mjs";

export async function POST(request) {
  try {
    const { title, slug, copyCodePrefix, imageUrl, description, adminId } =
      await request.json();
    const normalizedPrefix = normalizeCopyCodePrefix(copyCodePrefix);
    if (!normalizedPrefix) {
      return NextResponse.json(
        { message: "กรุณากรอกรหัสนำหน้าเป็นตัวอักษรภาษาอังกฤษ 1-4 ตัว" },
        { status: 400 }
      );
    }
    console.log(adminId);
    const newCategory = {
      title,
      slug,
      copyCodePrefix: normalizedPrefix,
      imageUrl,
      description,
    };
    console.log("newCategory", newCategory);

    const exitingCategory = await db.category.findUnique({
      where: {
        slug,
      },
    });
    if (exitingCategory) {
      return NextResponse.json(
        {
          data: null,
          message: "มีหมวดหมู่นี้อยู่แล้ว",
        },
        { status: 409 }
      );
    }
    const category = await db.category.create({
      data: newCategory,
    });
    console.log(category);

    await db.activity.create({
      data: {
        type: "CREATE_CATEGORY",
        categoryId: category.id,
        userProfileId: adminId,
      },
    });
    console.log("CREATE_CATEGORY");

    return NextResponse.json(category);
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      {
        message:
          error.code === "P2002"
            ? "รหัสนำหน้าหรือชื่อหมวดหมู่นี้ถูกใช้แล้ว"
            : "เกิดข้อผิดพลาดในการสร้างหมวดหมู่",
      },
      { status: error.code === "P2002" ? 409 : 500 }
    );
  }
}

export async function GET(request) {
  try {
    const categories = await db.category.findMany({
      orderBy: {
        createdAt: "desc",
      },
      include: {
        activities: {
          include: {
            userProfile: true,
          },
        },
      },
    });
    const filterCategories = categories.map((item) => {
      const creatorActivity = item.activities.find(
        (activity) => activity.type === "CREATE_CATEGORY"
      );
      const updaterActivity = item.activities
      .filter((activity) => activity.type === "UPDATE_CATEGORY")
      .sort((a, b) => (b.updatedAt ?? b.createdAt) - (a.updatedAt ?? a.createdAt))[0];


      return {
        ...item,
        creator: creatorActivity?.userProfile?.username || null,
        updater: updaterActivity?.userProfile?.username || null,
      };
    });

    return NextResponse.json(filterCategories);
  } catch (error) {
    console.log(error);
    return NextResponse.json(
      { message: "เกิดข้อผิดพลาดในการดึงข้อมูลหมวดหมู่", error },
      { status: 500 }
    );
  }
}
