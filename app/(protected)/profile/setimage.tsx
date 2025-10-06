// expo/RoPadel/app/(protected)/profile/setimage.tsx

import React, { useState, useCallback, useEffect } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { useTheme } from '@/src/context/ThemeContext';
import { useAuth } from '@/src/context/AuthContext';
import { useRouter } from 'expo-router';
import { db, storage } from '@/src/firebase/config';
import { doc, getDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import type { Player } from '@/src/types/player';
import Screen from '@/src/components/Screen';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { Image } from 'expo-image';

export default function SetImage() {
    const { colors } = useTheme();
    const router = useRouter();
    const { user } = useAuth();

    const [selectedImage, setSelectedImage] = useState<string | undefined>(undefined);
    const [currentPhotoURL, setCurrentPhotoURL] = useState<string | undefined>(undefined);
    const [uploading, setUploading] = useState(false);
    const [loading, setLoading] = useState(true);

    // Load current profile image
    const loadCurrentImage = useCallback(async () => {
        if (!user) return;
        setLoading(true);
        try {
            const refDoc = doc(db, 'players', user.uid);
            const snap = await getDoc(refDoc);
            if (snap.exists()) {
                const player = snap.data() as Player;
                setCurrentPhotoURL(player.photoURL);
            }
        } catch (e: any) {
            console.error('Failed to load current image:', e);
        } finally {
            setLoading(false);
        }
    }, [user]);

    useEffect(() => {
        loadCurrentImage();
    }, [loadCurrentImage]);

    // Pick image from library
    const pickImageAsync = async () => {
        try {
            console.log('🔄 Starting image picker...');

            let result = await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ['images'],
                allowsEditing: true,
                aspect: [1, 1],
                quality: 0.9,
            });

            console.log('📷 Image picker result:', result);

            if (!result.canceled && result.assets && result.assets[0]) {
                const asset = result.assets[0];
                console.log('✅ Image selected:', asset.uri);
                setSelectedImage(asset.uri);
            } else {
                console.log('❌ Image selection canceled');
                Alert.alert('Canceled', 'You did not select any image.');
            }
        } catch (error: any) {
            console.error('❌ Error picking image:', error);
            Alert.alert('Error', 'Failed to pick image: ' + error.message);
        }
    };

    // Upload image to Firebase Storage
    const uploadImageAsync = async () => {
        if (!selectedImage || !user) {
            Alert.alert('Error', 'No image selected or user not authenticated');
            return;
        }

        setUploading(true);

        try {
            console.log('🔄 Starting upload process...');
            console.log('📁 Selected image URI:', selectedImage);
            console.log('👤 User ID:', user.uid);
            console.log('🏠 Storage bucket:', storage.app.options.storageBucket);

            // Convert image URI to blob
            const response = await fetch(selectedImage);
            if (!response.ok) {
                throw new Error(`Failed to fetch image: ${response.status}`);
            }

            const blob = await response.blob();
            console.log('✅ Blob created, size:', blob.size, 'type:', blob.type);

            // Create storage reference
            const storagePath = `users/${user.uid}/profile.jpg`;
            const fileRef = ref(storage, storagePath);
            console.log('📁 Storage path:', storagePath);

            // Upload to Firebase Storage
            console.log('🔄 Uploading to Firebase Storage...');
            const uploadResult = await uploadBytes(fileRef, blob, {
                contentType: 'image/jpeg'
            });
            console.log('✅ Upload successful!');

            // Get download URL
            const downloadURL = await getDownloadURL(fileRef);
            console.log('✅ Download URL obtained:', downloadURL);

            // Update Firestore
            const playerRef = doc(db, 'players', user.uid);
            await updateDoc(playerRef, {
                photoURL: downloadURL,
                updatedAt: serverTimestamp(),
            });
            console.log('✅ Firestore updated successfully');

            setCurrentPhotoURL(downloadURL);
            setSelectedImage(undefined);
            Alert.alert('Success!', 'Profile photo updated successfully');

        } catch (error: any) {
            console.error('❌ Upload error:', error);
            Alert.alert('Upload Error', error.message || 'Failed to upload image');
        } finally {
            setUploading(false);
        }
    };

    // Reset selection
    const resetSelection = () => {
        setSelectedImage(undefined);
    };

    // Display image (selected or current)
    const displayImage = selectedImage || currentPhotoURL;

    return (
        <Screen includeTopInset>
            {/* Header */}
            <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 24 }}>
                <Pressable onPress={() => router.back()} style={{ padding: 6, marginRight: 8 }}>
                    <Ionicons name="chevron-back" size={24} color={colors.text} />
                </Pressable>
                <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>
                    Set Profile Image
                </Text>
            </View>

            {/* Image Display */}
            <View style={{ alignItems: 'center', marginBottom: 32 }}>
                {displayImage ? (
                    <Image
                        source={{ uri: displayImage }}
                        style={{
                            width: 200,
                            height: 200,
                            borderRadius: 100,
                            backgroundColor: colors.surface,
                            borderWidth: 3,
                            borderColor: selectedImage ? colors.primary : colors.border,
                        }}
                        contentFit="cover"
                        transition={200}
                    />
                ) : (
                    <View style={{
                        width: 200,
                        height: 200,
                        borderRadius: 100,
                        backgroundColor: colors.surface,
                        borderWidth: 3,
                        borderColor: colors.border,
                        alignItems: 'center',
                        justifyContent: 'center',
                    }}>
                        <Ionicons name="person-outline" size={80} color={colors.text} />
                    </View>
                )}

                {/* Status indicator */}
                <View style={{ marginTop: 12, alignItems: 'center' }}>
                    {selectedImage && (
                        <Text style={{
                            color: colors.primary,
                            fontSize: 14,
                            fontWeight: '600',
                            marginBottom: 4
                        }}>
                            New image selected
                        </Text>
                    )}
                    {uploading && (
                        <Text style={{ color: colors.text, fontSize: 12 }}>
                            Uploading...
                        </Text>
                    )}
                </View>
            </View>

            {/* Action Buttons */}
            <View style={{ gap: 16 }}>
                {/* Pick Image Button */}
                <Pressable
                    onPress={pickImageAsync}
                    disabled={uploading}
                    style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'center',
                        paddingVertical: 16,
                        paddingHorizontal: 24,
                        borderRadius: 12,
                        backgroundColor: colors.primary,
                        opacity: uploading ? 0.6 : 1,
                    }}
                >
                    <Ionicons
                        name="images-outline"
                        size={20}
                        color="#fff"
                        style={{ marginRight: 8 }}
                    />
                    <Text style={{ color: '#fff', fontWeight: '600', fontSize: 16 }}>
                        Choose from Gallery
                    </Text>
                </Pressable>

                {/* Upload Button (only show if image selected) */}
                {selectedImage && (
                    <Pressable
                        onPress={uploadImageAsync}
                        disabled={uploading}
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            paddingVertical: 16,
                            paddingHorizontal: 24,
                            borderRadius: 12,
                            backgroundColor: '#10B981',
                            opacity: uploading ? 0.6 : 1,
                        }}
                    >
                        <Ionicons
                            name="cloud-upload-outline"
                            size={20}
                            color="#fff"
                            style={{ marginRight: 8 }}
                        />
                        <Text style={{ color: '#fff', fontWeight: '600', fontSize: 16 }}>
                            {uploading ? 'Uploading...' : 'Save Image'}
                        </Text>
                    </Pressable>
                )}

                {/* Reset Button (only show if image selected) */}
                {selectedImage && (
                    <Pressable
                        onPress={resetSelection}
                        disabled={uploading}
                        style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            justifyContent: 'center',
                            paddingVertical: 12,
                            paddingHorizontal: 24,
                            borderRadius: 12,
                            borderWidth: 1,
                            borderColor: colors.border,
                            backgroundColor: 'transparent',
                        }}
                    >
                        <Ionicons
                            name="refresh-outline"
                            size={18}
                            color={colors.text}
                            style={{ marginRight: 8 }}
                        />
                        <Text style={{ color: colors.text, fontWeight: '500' }}>
                            Cancel Selection
                        </Text>
                    </Pressable>
                )}
            </View>

            {/* Debug Info (remove in production) */}
            {__DEV__ && (
                <View style={{ marginTop: 32, padding: 16, backgroundColor: colors.surface, borderRadius: 8 }}>
                    <Text style={{ color: colors.text, fontSize: 12, fontFamily: 'monospace' }}>
                        Debug Info:{'\n'}
                        Current: {currentPhotoURL ? 'Yes' : 'No'}{'\n'}
                        Selected: {selectedImage ? 'Yes' : 'No'}{'\n'}
                        Uploading: {uploading ? 'Yes' : 'No'}{'\n'}
                        User: {user?.uid || 'None'}
                    </Text>
                </View>
            )}
        </Screen>
    );
}