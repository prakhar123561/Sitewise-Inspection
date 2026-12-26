import { Platform } from 'react-native';
import RNFS from 'react-native-fs';
import { launchCamera } from 'react-native-image-picker';
import { check, PERMISSIONS, request, RESULTS, type Permission } from 'react-native-permissions';

const CAMERA: Permission = Platform.OS === 'ios' ? PERMISSIONS.IOS.CAMERA : PERMISSIONS.ANDROID.CAMERA;

async function ensureCameraPermission(): Promise<boolean> {
  const status = await check(CAMERA);
  if (status === RESULTS.GRANTED) return true;
  return (await request(CAMERA)) === RESULTS.GRANTED;
}

// Takes a photo and copies it into the app's private folder.
// Returns the saved path, or null if the inspector cancels.
export async function capturePhoto(prefix: string): Promise<string | null> {
  if (!(await ensureCameraPermission())) {
    throw new Error('Camera permission is needed to capture photos.');
  }

  const result = await launchCamera({
    mediaType: 'photo',
    quality: 0.7,
    saveToPhotos: false,
    cameraType: 'back',
  });

  if (result.didCancel) return null;
  if (result.errorCode) throw new Error(result.errorMessage ?? 'The camera could not take a photo.');

  const uri = result.assets?.[0]?.uri;
  if (!uri) throw new Error('No photo was returned by the camera.');

  const dir = `${RNFS.DocumentDirectoryPath}/inspection-photos`;
  await RNFS.mkdir(dir);
  const dest = `${dir}/${prefix}_${Date.now()}.jpg`;
  await RNFS.copyFile(uri.replace('file://', ''), dest);
  return dest;
}