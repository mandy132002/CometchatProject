import { CometChatUIKit, UIKitSettingsBuilder } from "@cometchat/chat-uikit-react";

let initialized = false;

export async function ensureCometChatInitialized() {
  if (initialized) return;
  const appId = import.meta.env.VITE_COMETCHAT_APP_ID;
  const region = import.meta.env.VITE_COMETCHAT_REGION;
  if (!appId || !region) {
    throw new Error("Missing VITE_COMETCHAT_APP_ID or VITE_COMETCHAT_REGION");
  }

  const settings = new UIKitSettingsBuilder()
    .setAppId(appId)
    .setRegion(region)
    .subscribePresenceForAllUsers()
    .build();

  await CometChatUIKit.init(settings);
  initialized = true;
}

export async function cometChatLoginWithToken(authToken: string) {
  await ensureCometChatInitialized();
  const existing = await CometChatUIKit.getLoggedinUser();
  if (existing) return existing;
  return CometChatUIKit.loginWithAuthToken(authToken);
}

export async function cometChatLogout() {
  initialized = false;
  await CometChatUIKit.logout();
}

