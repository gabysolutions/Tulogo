import type { OrderType } from "./order";
export const DETAIL_GENDERS = ["Dama", "Caballero", "Unisex"] as const;
export type DetailGender = (typeof DETAIL_GENDERS)[number];

export interface AddOrderLinkResponse {
  token: string;
}

export interface MessageResponse {
  message: string;
}

export interface OrderDetailItemPayload {
  orderResumeId: number;
  articleId: number;
  nickname: string;
  number: string; 
  size: string;
  gender: DetailGender;
  quantity?: number;
  observation: string;
}

export interface AddOrderDetailsPayload {
  details: OrderDetailItemPayload[];
}

export interface PublicOrderArticle {
   id: number;             
  teamName: string | null;
  articleId: number;
  article: string;
  category: string;
  fabricType: string;
  designImg: string;
  amount: number;            
  piecesRegistered: number;  
}

export interface PublicOrder {
  id: number;
  client: string;
  type: OrderType;
  articles: PublicOrderArticle[];
  expiresAt: string; 
}

export interface ArticleOption {
  id: number;
  name: string;
  designImg: string;  
  quota: number; 
  used: number; 
}

export interface GenderOption {
  value: DetailGender;
  label: string;
}

export interface DraftPiece {
  uid: string;
  orderResumeId: number | null; 
  nickname: string;
  number: string;
  size: string;
  gender: DetailGender;
  quantity: number;
  observation: string;
  sizeFlagged?: boolean;
}