from django.contrib.auth import authenticate
from django.contrib.auth.models import User
from rest_framework import permissions, status
from rest_framework.authentication import SessionAuthentication, TokenAuthentication
from rest_framework.authtoken.models import Token
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import UserRole
from .serializers import LoginSerializer, MeSerializer


class BaseLoginView(APIView):
    permission_classes = [permissions.AllowAny]
    allowed_roles: tuple[str, ...] = tuple()

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        identifier = serializer.validated_data["identifier"]
        password = serializer.validated_data["password"]

        user = self._find_user(identifier)
        if not user:
            return Response({"detail": "Sai thông tin đăng nhập."}, status=status.HTTP_400_BAD_REQUEST)

        authenticated = authenticate(request=request, username=user.username, password=password)
        if not authenticated:
            return Response({"detail": "Sai thông tin đăng nhập."}, status=status.HTTP_400_BAD_REQUEST)

        profile = getattr(authenticated, "profile", None)
        if not profile or profile.role not in self.allowed_roles:
            return Response({"detail": "Không có quyền đăng nhập tại cổng này."}, status=status.HTTP_403_FORBIDDEN)

        token, _ = Token.objects.get_or_create(user=authenticated)
        return Response({"user": MeSerializer(authenticated).data, "token": token.key}, status=status.HTTP_200_OK)

    @staticmethod
    def _find_user(identifier: str):
        return User.objects.filter(username=identifier).first() or User.objects.filter(email__iexact=identifier).first()


class StaffLoginView(BaseLoginView):
    allowed_roles = (UserRole.MANAGER, UserRole.RECEPTIONIST, UserRole.PT)


class MemberLoginView(BaseLoginView):
    allowed_roles = (UserRole.MEMBER,)


class MeView(APIView):
    authentication_classes = [TokenAuthentication, SessionAuthentication]
    permission_classes = [permissions.IsAuthenticated]

    def get(self, request):
        return Response(MeSerializer(request.user).data)


class LogoutView(APIView):
    authentication_classes = [TokenAuthentication, SessionAuthentication]
    permission_classes = [permissions.IsAuthenticated]

    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        return Response({"detail": "Đăng xuất thành công."})
