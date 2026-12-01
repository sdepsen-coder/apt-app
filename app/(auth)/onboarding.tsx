import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { FlatList, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/Button';
import { useAuthStore } from '@/features/auth/auth.store';

const SLIDES = [
  {
    title: 'Aidatınızı kolayca takip edin',
    body: 'Güncel borcunuzu, ödeme geçmişinizi ve makbuzlarınızı tek yerden görün.',
  },
  {
    title: 'Arızayı fotoğrafla bildirin',
    body: 'Talebinizin durumunu adım adım izleyin, gelişmelerden anında haberdar olun.',
  },
  {
    title: 'Duyurular elinizin altında',
    body: 'Yönetimden gelen önemli duyuruları ve acil uyarıları kaçırmayın.',
  },
];

export default function Onboarding() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const markSeen = useAuthStore((s) => s.markOnboardingSeen);
  const listRef = useRef<FlatList>(null);
  const [index, setIndex] = useState(0);
  const last = index === SLIDES.length - 1;

  const finish = async () => {
    await markSeen();
    router.replace('/(auth)/login');
  };

  return (
    <SafeAreaView className="flex-1 bg-white">
      <FlatList
        ref={listRef}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s) => s.title}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
        renderItem={({ item }) => (
          <View style={{ width }} className="flex-1 justify-center px-8">
            <View className="mb-8 h-40 w-40 items-center justify-center self-center rounded-full bg-brand-100">
              <Text className="text-6xl">🏢</Text>
            </View>
            <Text className="mb-3 text-center text-3xl font-bold text-slate-900">{item.title}</Text>
            <Text className="text-center text-lg text-slate-600">{item.body}</Text>
          </View>
        )}
      />
      <View className="flex-row justify-center gap-2 pb-4">
        {SLIDES.map((s, i) => (
          <View
            key={s.title}
            className={`h-2 rounded-full ${i === index ? 'w-6 bg-brand-700' : 'w-2 bg-slate-300'}`}
          />
        ))}
      </View>
      <View className="gap-2 px-6 pb-6">
        <Button
          title={last ? 'Başla' : 'İleri'}
          onPress={() =>
            last ? void finish() : listRef.current?.scrollToIndex({ index: index + 1 })
          }
        />
        {!last ? <Button title="Geç" variant="ghost" onPress={() => void finish()} /> : null}
      </View>
    </SafeAreaView>
  );
}
