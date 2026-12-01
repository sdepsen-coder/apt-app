import AsyncStorage from '@react-native-async-storage/async-storage';

const ONBOARDING_KEY = 'apartman:onboarding-seen';

export async function getOnboardingSeen(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(ONBOARDING_KEY)) === '1';
  } catch {
    return false;
  }
}

export async function setOnboardingSeen(): Promise<void> {
  try {
    await AsyncStorage.setItem(ONBOARDING_KEY, '1');
  } catch {
    // kritik değil
  }
}
