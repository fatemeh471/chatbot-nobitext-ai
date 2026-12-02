import {
  OPENROUTER_API_KEY,
  OPENROUTER_BASE,
  openRouterHeaders,
} from "@/lib/openrouter";

export async function GET() {
  if (!OPENROUTER_API_KEY) {
    return Response.json(
      { error: "کلید API پیدا نشد", models: [] },
      { status: 500 },
    );
  }

  try {
    const response = await fetch(`${OPENROUTER_BASE}/models`, {
      headers: openRouterHeaders(),
      cache: "no-store",
    });

    if (!response.ok) {
      return Response.json(
        { error: "دریافت مدل‌ها ناموفق بود", models: [] },
        { status: 502 },
      );
    }

    const data = await response.json();

    const freeModels = data.data.filter((model: any) => {
      const prompt = Number(model.pricing?.prompt ?? 1);
      const completion = Number(model.pricing?.completion ?? 1);

      return model.id?.endsWith(":free") || (prompt === 0 && completion === 0);
    });

    const models = freeModels.slice(0, 100).map((model: any) => ({
      name: model.id,
      label: model.name || model.id,
      contextLength: model.context_length || 0,
      free: true,
    }));

    return Response.json({
      models,
      total: models.length,
    });
  } catch (error) {
    console.error(error);

    return Response.json(
      { error: "ارتباط با OpenRouter برقرار نشد", models: [] },
      { status: 503 },
    );
  }
}
