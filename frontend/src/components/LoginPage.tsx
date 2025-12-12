import { useState } from "react";
import { Eye, EyeOff, Lock, Mail } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { useAppState } from "../context/app-state";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Checkbox } from "./ui/checkbox";
import { Input } from "./ui/input";
import { Separator } from "./ui/separator";
import axios from "axios";
import { CartItem } from "../types"; // ✅ 타입 임포트 추가

// 동적 API URL 설정
const getApiUrl = () => {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) return envUrl;
  const hostname = window.location.hostname;
  return `${window.location.protocol}//${hostname}:8000`;
};
const API_URL = getApiUrl();

// ✅ [추가됨] 타입 가드 함수: 이 객체가 진짜 CartItem인지 검사합니다.
// item is CartItem 구문은 TypeScript에게 "이 함수가 true면 얘는 CartItem이야"라고 알려줍니다.
function isCartItem(item: any): item is CartItem {
  return (
    typeof item === "object" &&
    item !== null &&
    typeof item.productId === "string" && // 최소한 productId는 문자열이어야 함
    typeof item.quantity === "number"     // 최소한 수량은 숫자여야 함
  );
}

export function LoginPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login } = useAppState();
  const [email, setEmail] = useState(
    typeof location.state?.email === "string" ? location.state.email : ""
  );
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [loginError, setLoginError] = useState("");

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    console.log("[LoginPage v2] 로그인 시도 시작");

    setLoginError("");

    if (!email || !password) {
      setLoginError("아이디와 비밀번호를 입력해주세요.");
      return;
    }

    setIsLoading(true);
    try {
      // 1. 로그인 요청
      const response = await axios.post(
        `${API_URL}/api/auth/login`,
        {
          email,
          password,
          remember: rememberMe,
        },
        {
          withCredentials: true,
          timeout: 10000,
          skipAuthRefresh: true,
        } as any
      );

      const user = response.data;

      // ============================================================
      // 🛒 [수정됨] 장바구니 병합 로직 (타입 안전성 강화 버전)
      // ============================================================
      try {
        const STORAGE_KEY = "cart-storage"; // useCart.ts와 키 이름 일치 확인
        const localCartJson = localStorage.getItem(STORAGE_KEY);

        if (localCartJson) {
          try {
            const parsedData = JSON.parse(localCartJson);

            // 배열인지 확인
            if (Array.isArray(parsedData) && parsedData.length > 0) {
              
              // ✅ [핵심] 이상한 데이터는 걸러내고, 유효한(CartItem) 것만 남깁니다.
              const validItems = parsedData.filter(isCartItem);

              if (validItems.length > 0) {
                console.log(`🛒 유효한 로컬 장바구니 아이템 ${validItems.length}개 발견`);

                // 백엔드 전송용 데이터 변환
                // 이제 item은 'any'가 아니라 확실한 'CartItem' 타입입니다.
                const mergePayload = {
                  items: validItems.map((item) => ({
                    productId: item.productId,
                    quantity: item.quantity,
                    selectedColor: item.selectedColor || null,
                    selectedSize: item.selectedSize || null,
                    priceSnapshot: item.priceSnapshot ?? item.product?.price,
                    nameSnapshot: item.nameSnapshot ?? item.product?.name,
                    imageSnapshot: item.imageSnapshot ?? item.product?.image,
                  })),
                };

                // 서버 병합 API 호출
                await axios.put(`${API_URL}/api/cart`, mergePayload, {
                  withCredentials: true,
                });

                console.log("✅ 장바구니 병합 완료");
                localStorage.removeItem(STORAGE_KEY);
              } else {
                console.warn("⚠️ 로컬 스토리지에 데이터는 있지만, 유효한 장바구니 형식이 아닙니다.");
              }
            }
          } catch (jsonError) {
            console.error("⚠️ 로컬 장바구니 JSON 파싱 실패:", jsonError);
          }
        }
      } catch (cartError) {
        console.error("⚠️ 장바구니 병합 중 통신 오류:", cartError);
      }
      // ============================================================

      login({
        id: user._id,
        email: user.email,
        name: user.name,
        phone: user.phone || "",
        address: user.address || "",
        points: typeof user.points === "number" ? user.points : 0,
        recentlyViewed: Array.isArray(user.recentlyViewed)
          ? user.recentlyViewed
          : [],
        isSeller: user.isSeller || false,
        sellerInfo: user.sellerInfo || undefined,
      });

      toast.success(`환영합니다, ${user.name}님!`);
      navigate("/");
    } catch (error: any) {
      console.error("[LoginPage v2] Login error:", error);
      let errorMessage = "로그인에 실패했습니다.";

      if (error.response) {
        errorMessage =
          error.response.data?.detail ||
          error.response.data?.message ||
          "아이디 또는 비밀번호가 올바르지 않습니다.";
      } else if (error.request) {
        errorMessage = "서버에 연결할 수 없습니다.";
      }

      setLoginError(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen br-brand-main">
      <div className="mx-auto flex min-h-screen w-full max-w-4xl flex-col items-center justify-center px-6 py-12">
        <Card className="w-full max-w-lg border-gray-200 bg-white/95 p-8 shadow">
          <div className="mb-6 text-center">
            <h1 className="text-2xl font-semibold text-gray-900">로그인</h1>
            <p className="mt-1 text-sm text-gray-500">
              가입하신 아이디와 비밀번호를 입력해 주세요.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                아이디
              </label>
              <div className="relative flex items-center">
                <Mail className="absolute left-3 h-4 w-4 text-gray-400" />
                <Input
                  type="text"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value);
                    if (loginError) setLoginError("");
                  }}
                  placeholder="아이디를 입력해주세요"
                  className={`h-11 pl-10 ${
                    loginError
                      ? "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-500/50"
                      : ""
                  }`}
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                비밀번호
              </label>
              <div className="relative flex items-center">
                <Lock className="absolute left-3 h-4 w-4 text-gray-400" />
                <Input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => {
                    setPassword(event.target.value);
                    if (loginError) setLoginError("");
                  }}
                  placeholder="••••••••"
                  className={`h-11 pl-10 pr-10 ${
                    loginError
                      ? "border-red-500 focus-visible:border-red-500 focus-visible:ring-red-500/50"
                      : ""
                  }`}
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 text-gray-400">
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {loginError && (
                <p className="mt-1 text-sm text-red-500">{loginError}</p>
              )}
            </div>

            <div className="flex items-center justify-between text-sm text-gray-600">
              <div className="flex items-center gap-2">
                <Checkbox
                  id="remember"
                  checked={rememberMe}
                  onCheckedChange={(value) => setRememberMe(Boolean(value))}
                />
                <label htmlFor="remember" className="cursor-pointer">
                  로그인 상태 유지
                </label>
              </div>
              <button
                type="button"
                className="text-gray-500 hover:text-gray-700"
                onClick={() =>
                  toast.info("비밀번호 찾기 기능은 준비 중입니다.")
                }>
                비밀번호를 잊으셨나요?
              </button>
            </div>

            <Button
              type="submit"
              className="h-11 w-full bg-gray-900 text-white hover:bg-black"
              disabled={isLoading}>
              {isLoading ? "로그인 중..." : "로그인"}
            </Button>
          </form>

          <Separator className="my-6" />

          <div className="space-y-3">
            <Button
              variant="outline"
              className="h-11 w-full gap-2"
              onClick={() => toast.info("카카오 로그인은 준비 중입니다.")}>
              카카오로 시작하기
            </Button>
            <Button
              variant="outline"
              className="h-11 w-full gap-2"
              onClick={() => toast.info("네이버 로그인은 준비 중입니다.")}>
              네이버로 시작하기
            </Button>
          </div>

          <Separator className="my-6" />

          <div className="text-center text-sm text-gray-600">
            아직 계정이 없으신가요?{" "}
            <button
              type="button"
              className="font-medium text-gray-900 underline"
              onClick={() => navigate("/signup", { state: { email } })}>
              회원가입
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
}