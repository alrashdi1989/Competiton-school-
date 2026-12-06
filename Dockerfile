# 1) Build the Angular app into api/wwwroot
FROM node:22-alpine AS web
WORKDIR /src/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY web/ ./
RUN npx ng build

# 2) Publish the API together with the built app
FROM mcr.microsoft.com/dotnet/sdk:10.0 AS api
WORKDIR /src
COPY api/Tahadi.Api.csproj api/
RUN dotnet restore api/Tahadi.Api.csproj
COPY api/ api/
COPY --from=web /src/api/wwwroot api/wwwroot
RUN dotnet publish api/Tahadi.Api.csproj -c Release -o /app --no-restore

# 3) Run. Set Admin__Pin; keep /data on a volume so results survive restarts.
FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=api /app ./
# The image runs as the non-root user "app": give it the data folder.
USER root
RUN mkdir -p /data && chown app /data
USER app
ENV ASPNETCORE_HTTP_PORTS=8080 \
    ConnectionStrings__Db="Data Source=/data/tahadi.db"
VOLUME /data
EXPOSE 8080
ENTRYPOINT ["dotnet", "Tahadi.Api.dll"]
