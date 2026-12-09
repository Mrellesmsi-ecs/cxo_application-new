// screens/Placeholder.tsx
import { View, Text } from "react-native";
import { useRoute } from "@react-navigation/native";
export default function Placeholder() {
  const { params } = useRoute<any>();
  return (
    <View style={{ flex: 1, backgroundColor: "#000", padding: 16 }}>
      <Text style={{ color: "#fff", fontSize: 22, fontWeight: "700" }}>
        {params?.title ?? params?.name ?? "Detail"}
      </Text>
      <Text style={{ color: "#888", marginTop: 8 }}>
        {JSON.stringify(params)}
      </Text>
    </View>
  );
}
