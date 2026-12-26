import React from "react";
import { Pressable, PressableProps } from "react-native";
import { useCan } from "@/hooks/useCan";
import { Permission } from "@/lib/access";

interface ActionPressableProps extends PressableProps {
  requires: Permission;
  className?: string;
  /** Rows that also show information stay visible and only stop reacting. */
  whenDenied?: "hide" | "disable";
}

/** A Pressable that needs a right given by the Boss. */
export function ActionPressable({
  requires,
  whenDenied = "hide",
  disabled,
  ...rest
}: ActionPressableProps) {
  const allowed = useCan(requires);
  if (!allowed && whenDenied === "hide") return null;
  return <Pressable {...rest} disabled={disabled || !allowed} />;
}
