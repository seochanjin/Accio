import { useState, useRef, useEffect, useCallback } from "react";
import axios from "axios";
import { toast } from "sonner";
import { CartItem, User } from "../types";
import {
    getCartKey,
    cloneCart,
    mergeCartEntries,
    buildCartItemPayload,
} from "../utils/cartUtils";

// ✅ 동적 API URL 설정 (app-state.tsx, LoginPage.tsx와 통일)
const getApiUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) return envUrl;
  const hostname = window.location.hostname;
  return `${window.location.protocol}//${hostname}:8000`;
};
const API_URL = getApiUrl();
const withBase = (path: string) => (API_URL ? `${API_URL}${path}` : path);

// ✅ 로컬 스토리지 키 (LoginPage.tsx와 통일)
const STORAGE_KEY = "cart-storage";

export function useCart(user: User | null) {
    // 1. 초기화
    const [cart, setCart] = useState<CartItem[]>(() => {
        if (typeof window === "undefined") return [];
        try {
            const saved = localStorage.getItem(STORAGE_KEY);
            return saved ? JSON.parse(saved) : [];
        } catch (error) {
            console.error("로컬 스토리지 로드 실패", error);
            return [];
        }
    });

    const cartRef = useRef<CartItem[]>(cart);
    const prevUserRef = useRef<User | null>(user);

    // 2. 상태 동기화 및 로그아웃 감지
    useEffect(() => {
        const prevUser = prevUserRef.current;
        const currentUser = user;
        
        cartRef.current = cart;

        // 로그아웃 감지 -> 비우기
        if (prevUser && !currentUser) {
            console.log("👋 로그아웃 감지: 로컬 장바구니 청소");
            setCart([]); 
            localStorage.removeItem(STORAGE_KEY); 
        } 
        // 비로그인 상태 -> 저장
        else if (!currentUser) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
        }

        prevUserRef.current = currentUser;
    }, [cart, user]);

    // --- 서버 매핑 및 조회 ---

    const mapServerData = useCallback((serverItems: any[]) => {
        const prevCart = cartRef.current;
        const productMap = new Map(
            prevCart.map((item) => [getCartKey(item), item.product])
        );

        return serverItems.map((item: any) => {
            const key = getCartKey({
                productId: item.productId,
                selectedColor: item.selectedColor,
                selectedSize: item.selectedSize
            });
            return {
                id: item.id ?? item._id,
                productId: item.productId,
                quantity: item.quantity,
                selectedColor: item.selectedColor,
                selectedSize: item.selectedSize,
                priceSnapshot: item.priceSnapshot,
                nameSnapshot: item.nameSnapshot,
                imageSnapshot: item.imageSnapshot,
                product: productMap.get(key),
            };
        });
    }, []);

    const fetchCartFromServer = useCallback(async () => {
        if (!user) return;
        try {
            const response = await axios.get(withBase("/api/cart/"), { withCredentials: true });
            setCart(mapServerData(response.data.items || []));
        } catch (error) {
            console.error("Failed to fetch cart:", error);
        }
    }, [user, mapServerData]);

    useEffect(() => {
        if (!user) return;
        const syncCart = async () => {
            try {
                const response = await axios.get(withBase("/api/cart/"), { withCredentials: true });
                setCart(mapServerData(response.data.items || []));
            } catch (error) {
                console.error("Cart sync error:", error);
            }
        };
        void syncCart();
    }, [user, mapServerData]);

    // --- 기능 구현 (에러 처리 강화됨) ---

    // 1. 추가
    const addToCart = useCallback(async (newItem: CartItem) => {
        setCart((prev) => mergeCartEntries(prev, [newItem]));
        
        if (!user) return;

        try {
            await axios.post(withBase("/api/cart/items"), buildCartItemPayload(newItem), { withCredentials: true });
        } catch (error: any) {
            console.error("Failed to add to cart:", error);
            
            // 🛡️ 상세 에러 처리 적용
            let message = "장바구니 저장 실패";
            if (axios.isAxiosError(error)) {
                message = error.response?.data?.detail || error.response?.data?.message || "서버 통신 오류";
            }
            toast.error(message);
            
            // 롤백을 위해 서버 상태 다시 불러오기
            fetchCartFromServer();
        }
    }, [user, fetchCartFromServer]);

    // 2. 삭제
    const removeFromCart = useCallback(async (index: number) => {
        let targetId: string | undefined;
        setCart((prev) => {
            const target = prev[index];
            targetId = target?.id;
            return prev.filter((_, i) => i !== index);
        });

        if (!user || !targetId) return;

        try {
            await axios.delete(withBase(`/api/cart/items/${targetId}`), { withCredentials: true });
        } catch (error: any) {
            console.error("Failed to remove item:", error);
            // 🛡️ 상세 에러 처리 적용
            let message = "삭제 실패";
            if (axios.isAxiosError(error)) {
                 message = error.response?.data?.detail || "서버 통신 오류";
            }
            toast.error(message);
            fetchCartFromServer();
        }
    }, [user, fetchCartFromServer]);

    // 3. 수량 변경
    const updateCartItem = useCallback(async (index: number, quantity: number) => {
        if (quantity < 1) {
            removeFromCart(index);
            return;
        }
        let targetId: string | undefined;
        setCart((prev) => {
            const next = [...prev];
            if(!next[index]) return prev;
            targetId = next[index].id;
            next[index] = { ...next[index], quantity };
            return next;
        });

        if (!user || !targetId) return;

        try {
            await axios.patch(withBase(`/api/cart/items/${targetId}`), { quantity }, { withCredentials: true });
        } catch (error: any) {
             console.error("Failed to update quantity:", error);
            // 🛡️ 상세 에러 처리 적용
            let message = "수량 변경 실패";
            if (axios.isAxiosError(error)) {
                 message = error.response?.data?.detail || "서버 통신 오류";
            }
            toast.error(message);
            fetchCartFromServer();
        }
    }, [user, removeFromCart, fetchCartFromServer]);

    // 4. 일괄 삭제
    const removeItemsById = useCallback(async (ids: string[]) => {
        if (!ids.length) return;
        setCart((prev) => prev.filter((item) => !item.id || !ids.includes(item.id)));

        if (!user) return;
        try {
            await axios.post(withBase("/api/cart/items/delete-batch"), { item_ids: ids }, { withCredentials: true });
            fetchCartFromServer();
        } catch (error: any) {
             console.error("Failed to batch delete:", error);
            // 🛡️ 상세 에러 처리 적용
            let message = "일괄 삭제 실패";
            if (axios.isAxiosError(error)) {
                 message = error.response?.data?.detail || "서버 통신 오류";
            }
            toast.error(message);
            fetchCartFromServer();
        }
    }, [user, fetchCartFromServer]);

    return {
        cart,
        addToCart,
        removeFromCart,
        updateCartItem,
        removeItemsById,
        refreshCart: fetchCartFromServer,
    };
}