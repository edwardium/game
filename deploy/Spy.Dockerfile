FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY games/spy/Spy.csproj .
COPY games/spy/*.cs .
COPY games/spy/wwwroot ./wwwroot
RUN dotnet publish Spy.csproj -p:PublicHosting=true -c Release -o /app

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /app .
USER app
ENTRYPOINT ["dotnet", "Spy.dll"]
