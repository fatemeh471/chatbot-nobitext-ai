import { ModelInfo } from "@/components/assistant.type";

export async function getModels(): Promise<ModelInfo[]> {
    const response = await fetch("/api/models");

    if (!response.ok) {
        throw new Error("دریافت مدل‌ها ناموفق بود");
    }

    const data = await response.json();

    return data.models ?? [];
}