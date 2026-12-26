import React, { useEffect, useState } from "react";
import { useWindowDimensions } from "react-native";
import { BossAiAssistantDrawer } from "@/components/overlays/BossAiAssistantDrawer";
import { TeamChatOverlay } from "@/components/overlays/TeamChatOverlay";
import { useAuthStore } from "@/store/authStore";
import { useUiStore } from "@/store/uiStore";

/**
 * Shared global overlay host mounted inside AppShell so all authenticated
 * role dashboards receive Team Chat, while BOSS additionally receives the
 * Boss-only AI Assistant Drawer without altering any page layout.
 */
export function GlobalOverlayHost() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const user = useAuthStore((s) => s.user);
  const requestedChatChannelId = useUiStore((s) => s.requestedChatChannelId);

  const [chatOpen, setChatOpen] = useState(false);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);

  const isBoss = user?.role === "BOSS";

  useEffect(() => {
    if (requestedChatChannelId) {
      if (!isDesktop && aiDrawerOpen) setAiDrawerOpen(false);
      setChatOpen(true);
    }
  }, [requestedChatChannelId, isDesktop, aiDrawerOpen]);

  // Ensure Boss AI Drawer closes if role changes away from BOSS
  useEffect(() => {
    if (!isBoss && aiDrawerOpen) {
      setAiDrawerOpen(false);
    }
  }, [isBoss, aiDrawerOpen]);

  if (!user) {
    return null;
  }

  // On mobile, keep floating pills above the bottom navigation dock
  const bottomOffset = isDesktop ? 20 : 86;
  // When Boss AI drawer (400px) is open on desktop, shift Team Chat left so they never collide
  const chatRightOffset = isDesktop && isBoss && aiDrawerOpen ? 416 : 20;

  return (
    <>
      <TeamChatOverlay
        isOpen={chatOpen}
        onOpen={() => {
          if (!isDesktop && aiDrawerOpen) setAiDrawerOpen(false);
          setChatOpen(true);
        }}
        onClose={() => setChatOpen(false)}
        rightOffset={chatRightOffset}
        bottomOffset={bottomOffset}
      />

      {isBoss && (isDesktop || !chatOpen) ? (
        <BossAiAssistantDrawer
          isOpen={aiDrawerOpen}
          onOpen={() => {
            if (!isDesktop && chatOpen) setChatOpen(false);
            setAiDrawerOpen(true);
          }}
          onClose={() => setAiDrawerOpen(false)}
          triggerBottomOffset={chatOpen && isDesktop ? bottomOffset : bottomOffset + 56}
          triggerRightOffset={chatOpen && isDesktop ? 416 : 20}
        />
      ) : null}
    </>
  );
}
