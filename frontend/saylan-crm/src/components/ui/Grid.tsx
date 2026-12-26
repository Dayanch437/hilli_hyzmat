import React from "react";
import { Platform, View, ViewProps } from "react-native";

type MobileSpan = 1 | 2 | 3 | 4;
type TabletSpan = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
type DesktopSpan = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;

interface GridProps extends ViewProps {
  children: React.ReactNode;
  className?: string;
}

export function Grid({ children, className = "", style, ...rest }: GridProps) {
  if (Platform.OS === "web") {
    return (
      <View
        className={`crm-grid ${className}`}
        style={style}
        {...rest}
      >
        {children}
      </View>
    );
  }

  return (
    <View
      className={`flex-row flex-wrap -mx-1.5 ${className}`}
      style={style}
      {...rest}
    >
      {children}
    </View>
  );
}

interface GridItemProps extends ViewProps {
  mobile?: MobileSpan;
  tablet?: TabletSpan;
  desktop?: DesktopSpan;
  children: React.ReactNode;
  className?: string;
}

export function GridItem({
  mobile = 4,
  tablet = 8,
  desktop = 12,
  children,
  className = "",
  style,
  ...rest
}: GridItemProps) {
  if (Platform.OS === "web") {
    const spanClasses = `crm-col-m-${mobile} crm-col-t-${tablet} crm-col-d-${desktop}`;
    return (
      <View
        className={`${spanClasses} min-w-0 ${className}`}
        style={style}
        {...rest}
      >
        {children}
      </View>
    );
  }

  const widthPct = `${Math.round((mobile / 4) * 100)}%` as `${number}%`;
  return (
    <View
      className={`px-1.5 mb-3 min-w-0 ${className}`}
      style={[{ width: widthPct }, style]}
      {...rest}
    >
      {children}
    </View>
  );
}
