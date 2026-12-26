import { Redirect } from "expo-router";

export default function ProductionIndex() {
  return <Redirect href="/production/dashboard" />;
}
