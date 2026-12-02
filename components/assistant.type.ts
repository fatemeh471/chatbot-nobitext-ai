export type Message = {
    role: "user" | "assistant";
    content: string;
};

export type ModelInfo = {
    name: string;
    label: string;
    contextLength: number;
    free: boolean;
};
export type ConnectionStatus = "loading" | "online" | "offline";
