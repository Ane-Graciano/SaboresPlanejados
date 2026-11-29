import React, { useState, useEffect } from 'react';
import { StyleSheet, View, Text } from 'react-native';
import { useVideoPlayer, VideoView } from 'expo-video';
import { WebView } from 'react-native-webview';
import { Ionicons } from '@expo/vector-icons';

interface RecipeVideoPlayerProps {
  videoUrl?: string;
}

export function RecipeVideoPlayer({ videoUrl }: RecipeVideoPlayerProps) {
  const [hasError, setHasError] = useState(false);

  const isYouTube = videoUrl && (videoUrl.includes('youtube.com') || videoUrl.includes('youtu.be'));

  // Garante que a URL do embed do YouTube tenha os parâmetros corretos para evitar o erro 153
  const getEmbedUrl = (url: string) => {
    if (!url) return '';
    const separator = url.includes('?') ? '&' : '?';
    // Adiciona enablejsapi=1 e rel=0 para evitar bloqueios de embed do YouTube
    return `${url}${separator}enablejsapi=1&rel=0&playsinline=1`;
  };

  const player = useVideoPlayer(!isYouTube ? videoUrl || '' : '', (playerInstance) => {
    playerInstance.loop = true;
  });

  useEffect(() => {
    setHasError(false);
  }, [videoUrl]);

  if (!videoUrl) {
    return (
      <View style={styles.fallbackContainer}>
        <Ionicons name="videocam-off-outline" size={32} color="#8A7560" />
        <Text style={styles.fallbackText}>
          Vídeo de preparo não disponível para esta receita.
        </Text>
      </View>
    );
  }

  if (isYouTube) {
    const finalYoutubeUrl = getEmbedUrl(videoUrl);
    const htmlContent = `
      <!DOCTYPE html>
      <html>
        <head>
          <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
          <style>
            body { margin: 0; background-color: #1a1a1a; display: flex; justify-content: center; align-items: center; height: 100vh; overflow: hidden; }
            iframe { width: 100%; height: 100%; border: none; }
          </style>
        </head>
        <body>
          <iframe src="${finalYoutubeUrl}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>
        </body>
      </html>
    `;

    return (
      <View style={styles.container}>
        <WebView
          originWhitelist={['*']}
          source={{ html: htmlContent }}
          style={styles.video}
          javaScriptEnabled={true}
          domStorageEnabled={true}
          allowsFullscreenVideo={true}
          mediaPlaybackRequiresUserAction={false}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <VideoView
        style={styles.video}
        player={player}
        contentFit="cover"
        nativeControls
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    height: 240,
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
  },
  video: {
    width: '100%',
    height: '100%',
  },
  fallbackContainer: {
    width: '100%',
    height: 160,
    backgroundColor: '#F5EDE2',
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: '#E0D0BC',
  },
  fallbackText: {
    fontSize: 13,
    color: '#8A7560',
    textAlign: 'center',
    marginTop: 8,
  },
});