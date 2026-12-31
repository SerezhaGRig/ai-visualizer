import { createContext, useContext } from 'react';

export interface ChatLauncher {
  isChatOpen: boolean;
  openChat: () => void;
}

const noop = () => {};

export const ChatLauncherContext = createContext<ChatLauncher>({
  isChatOpen: false,
  openChat: noop,
});

/** Lets any component open the floating AI designer chat. */
export function useChatLauncher(): ChatLauncher {
  return useContext(ChatLauncherContext);
}
