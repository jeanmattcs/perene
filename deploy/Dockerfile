FROM mcr.microsoft.com/dotnet/aspnet:10.0@sha256:aac50ceef10391e78a899e3d2ccd00bbafa2dcb56ccf4586cbccf00edb84fc21
WORKDIR /app
COPY local-data/publish/ ./
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet","Perene.Api.dll"]
