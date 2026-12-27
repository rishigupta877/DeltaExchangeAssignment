import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ProductSymbol } from './config/symbols';

export type RootStackParamList = {
  Products: undefined;
  ProductDetail: { symbol: ProductSymbol };
};

export type ScreenProps<Name extends keyof RootStackParamList> =
  NativeStackScreenProps<RootStackParamList, Name>;
