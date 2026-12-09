// screens/agenda/AgendaDetailScreen.tsx
import { View, Text } from "react-native";
import { useRoute } from "@react-navigation/native";

export default function AgendaDetailScreen() {
  const { params } = useRoute<any>();
  return (
    <View style={{ flex: 1, backgroundColor: "#000", padding: 16 }}>
      <Text style={{ color: "#fff", fontSize: 22, fontWeight: "700" }}>
        {params?.title ?? "Agenda"}
      </Text>
      <Text style={{ color: "#888", marginTop: 8 }}>
        id: {params?.agendaId ?? "—"}
      </Text>
    </View>
  );
}
