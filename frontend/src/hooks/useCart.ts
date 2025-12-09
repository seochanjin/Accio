import { useState, useRef, useEffect, useCallback } from "react";
import axios from "axios";
import { toast } from "sonner";
import { CartItem, User } from "../types";
import {
    getCartKey,
    cloneCart,
    mergeCartEntries,
    buildCartItemPayload,
    mapServerCart // utils에 추가 필요 (아래 참고)
} from "../utils/cartUtils";

const API_URL = (import.meta.env.VITE_API_URL as string) || "";
const withBase = (path: string) => (API_URL ? `${API_URL}${path}` : path);

export function useCart(user: User | null) {
    const [cart, setCart] = useState<CartItem[]>([]);
    const cartRef = useRef<CartItem[]>([]);
    const guestCartRef = useRef<CartItem[]>([]);

    useEffect(() => {
        cartRef.current = cart;
    }, [cart]);

    // 서버 매핑 로직 (내부 함수)
    const mapServerData = useCallback((serverItems: any[]) => {
        // 기존 utils에 mapServerCart가 없다면 여기서 직접 구현하거나 utils에 추가해야 함.
        // 안전하게 여기서 구현:
        const prevCart = cartRef.current;
        const productMap = new Map(
            prevCart.map((item) => [getCartKey(item), item.product])
        );

        return serverItems.map((item: any) => {
            // 서버 데이터 구조에 따라 id/_id 처리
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

    // 동기화 로직
    useEffect(() => {
        if (!user) {
            if (cart.length > 0) guestCartRef.current = cloneCart(cart);
            return;
        }

        const syncCart = async () => {
            try {
                const response = await axios.get(withBase("/api/cart/"), { withCredentials: true });
                const serverCart = mapServerData(response.data.items || []);

                let finalCart = serverCart;
                const pendingUpload = guestCartRef.current;

                if (pendingUpload.length > 0) {
                    finalCart = mergeCartEntries(serverCart, pendingUpload);
                    await axios.put(
                        withBase("/api/cart/"),
                        { items: finalCart.map(buildCartItemPayload) },
                        { withCredentials: true }
                    );
                    const refreshed = await axios.get(withBase("/api/cart/"), { withCredentials: true });
                    finalCart = mapServerData(refreshed.data.items || []);
                    guestCartRef.current = [];
                }
                setCart(finalCart);
            } catch (error) {
                console.error("Cart sync error:", error);
                toast.error("장바구니 동기화 실패");
            }
        };
        void syncCart();
    }, [user]);

    // 1. 추가
    const addToCart = useCallback(async (newItem: CartItem) => {
        setCart((prev) => mergeCartEntries(prev, [newItem]));
        if (!user) return;
        try {
            await axios.post(withBase("/api/cart/items"), buildCartItemPayload(newItem), { withCredentials: true });
            fetchCartFromServer();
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

    // 3. 수량 변경 (Update) - 추가됨!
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

    // 4. 일괄 삭제 (Batch Delete) - 추가됨!
    const removeItemsById = useCallback(async (ids: string[]) => {
        if (!ids.length) return;
        setCart((prev) => prev.filter((item) => !item.id || !ids.includes(item.id)));

        if (!user) return;
        try {
            await axios.post(withBase("/api/cart/items/delete-batch"), { item_ids: ids }, { withCredentials: true });
            fetchCartFromServer(); // 확실한 동기화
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