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

// const API_URL = (import.meta.env.VITE_API_URL as string) || "";
const getApiUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) return envUrl;
  const hostname = window.location.hostname;
  return `${window.location.protocol}//${hostname}:8000`;
};
const API_URL = getApiUrl();
const withBase = (path: string) => (API_URL ? `${API_URL}${path}` : path);

// ✅ 핵심 1: 키 이름 정의 (LoginPage.tsx와 맞춰야 함)
const STORAGE_KEY = "cart-storage";

export function useCart(user: User | null) {
    // ✅ 핵심 2: 초기화 시 로컬 스토리지에서 불러오기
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
    
    // ✅ 핵심 3: 로그아웃 감지를 위한 이전 유저 상태 기억
    const prevUserRef = useRef<User | null>(user);

    // ✅ 핵심 4: 저장 및 로그아웃 처리 로직
    useEffect(() => {
        const prevUser = prevUserRef.current;
        const currentUser = user;
        
        cartRef.current = cart; // 항상 최신 카트 상태 유지

        // [상황 A] 로그아웃 발생 (User가 있다가 없어짐) -> 장바구니 비우기
        if (prevUser && !currentUser) {
            console.log("👋 로그아웃 감지: 로컬 장바구니 청소");
            setCart([]); 
            localStorage.removeItem(STORAGE_KEY); 
        } 
        // [상황 B] 비로그인 상태에서 장바구니 변경됨 -> 로컬 스토리지에 저장
        else if (!currentUser) {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
        }

        prevUserRef.current = currentUser;
    }, [cart, user]);


    // --- (아래는 기존 로직과 동일) ---

    // 서버 매핑 로직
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

    // 로그인 시 서버 데이터 동기화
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

    // 1. 추가
    const addToCart = useCallback(async (newItem: CartItem) => {
        setCart((prev) => mergeCartEntries(prev, [newItem]));
        if (!user) return; // 비로그인은 위 useEffect가 알아서 저장함
        
        try {
            await axios.post(withBase("/api/cart/items"), buildCartItemPayload(newItem), { withCredentials: true });
            // fetchCartFromServer(); // 필요시 주석 해제
        } catch {
            toast.error("저장 실패");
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
        } catch {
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
        } catch {
            toast.error("수량 변경 실패");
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
        } catch {
            toast.error("일괄 삭제 실패");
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