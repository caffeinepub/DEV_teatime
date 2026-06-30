import type { Principal } from "@icp-sdk/core/principal";
export interface Some<T> {
    __kind__: "Some";
    value: T;
}
export interface None {
    __kind__: "None";
}
export type Option<T> = Some<T> | None;
export type SendResult = {
    __kind__: "ok";
    ok: null;
} | {
    __kind__: "err";
    err: string;
};
export interface backendInterface {
    addFriend(email: string): Promise<Array<string>>;
    listFriends(): Promise<Array<string>>;
    removeFriend(email: string): Promise<Array<string>>;
    sendTeaTime(): Promise<SendResult>;
    setAccessToken(token: string): Promise<void>;
}
