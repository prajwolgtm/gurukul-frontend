import { useLanguage as usePageLanguage } from '../i18n/language';
import { useState, useRef, useEffect } from 'react';
import { Camera, CircleCheck, CircleX, History, Image, Keyboard, RefreshCw, ScanLine, Users, X } from 'lucide-react';
import '../family.css';
import { Html5Qrcode } from 'html5-qrcode';
import api from '../api/client';
import GateRegister from '../components/GateRegister';

const isSecureCameraContext = () => {
  if (typeof window === 'undefined') return true;
  return window.isSecureContext || ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
};

const SecurityQRScanner = () => {
  const { t: translateLabel } = usePageLanguage();
  const [scanning, setScanning] = useState(false);
  const [startingCamera, setStartingCamera] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [manualCode, setManualCode] = useState('');
  const [showManual, setShowManual] = useState(false);
  const [insideVisitors, setInsideVisitors] = useState([]);
  const [insideLoading, setInsideLoading] = useState(false);
  const [cameraDevices, setCameraDevices] = useState([]);
  const [selectedCameraId, setSelectedCameraId] = useState('');
  const [cameraNotice, setCameraNotice] = useState('');
  const [registerRevision, setRegisterRevision] = useState(0);
  const scannerRef = useRef(null);
  const html5QrCodeRef = useRef(null);
  const fileScannerRef = useRef(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    return () => {
      // Cleanup: stop scanner when component unmounts
      if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
        html5QrCodeRef.current.stop().catch(err => console.error('Error stopping scanner:', err));
      }
    };
  }, []);

  useEffect(() => {
    loadInsideVisitors();
    primeCameraInfo();
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('scan') === '1') {
      setCameraNotice('Tap Start Camera Scanner to open the camera permission prompt.');
    }
  }, []);

  const waitForScannerElement = async () => {
    for (let attempt = 0; attempt < 12; attempt += 1) {
      if (scannerRef.current) return scannerRef.current;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    return null;
  };

  const primeCameraInfo = async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraNotice('This browser does not expose camera access. Use Chrome/Safari or scan from a saved QR photo.');
      return;
    }

    if (!isSecureCameraContext()) {
      setCameraNotice('Camera scanning requires HTTPS on phones. Open this site with https:// or use localhost during development.');
      return;
    }

    if (navigator.permissions?.query) {
      try {
        const permission = await navigator.permissions.query({ name: 'camera' });
        if (permission.state === 'denied') {
          setCameraNotice('Camera permission is blocked for this site. Enable it from browser site settings, then tap Start Camera Scanner again.');
        }
        permission.onchange = () => {
          if (permission.state === 'denied') {
            setCameraNotice('Camera permission is blocked for this site. Enable it from browser site settings, then tap Start Camera Scanner again.');
          } else {
            setCameraNotice('');
          }
        };
      } catch (err) {
        // Safari may not support camera permission querying. The real prompt still opens from getUserMedia.
      }
    }

    try {
      const cameras = await Html5Qrcode.getCameras();
      setCameraDevices(cameras || []);
      const backCamera = (cameras || []).find(camera => /back|rear|environment/i.test(camera.label));
      setSelectedCameraId((backCamera || cameras?.[0])?.id || '');
    } catch (err) {
      // Device labels/camera list can be hidden until the user grants permission.
    }
  };

  const loadInsideVisitors = async () => {
    setInsideLoading(true);
    try {
      const response = await api.get('/requests/gate/inside-visitors');
      setInsideVisitors(response.data?.data || []);
    } catch (err) {
      console.error('Error loading inside visitors:', err);
    } finally {
      setInsideLoading(false);
    }
  };

  const startScanning = async () => {
    try {
      setError('');
      setResult(null);
      setStartingCamera(true);
      setScanning(true);
      
      if (!navigator.mediaDevices?.getUserMedia) {
        setError('This browser cannot open the camera. Please use Chrome on Android, Safari on iPhone, or scan from a QR photo.');
        setScanning(false);
        return;
      }

      if (!isSecureCameraContext()) {
        setError('Camera access is blocked because this page is not running on HTTPS. Open the staff portal with https:// on phones, then try again.');
        setScanning(false);
        return;
      }

      const scannerElement = await waitForScannerElement();
      if (!scannerElement) {
        setError('Scanner could not open. Please refresh the page and try again.');
        setScanning(false);
        return;
      }

      if (html5QrCodeRef.current?.isScanning) {
        await html5QrCodeRef.current.stop();
        await html5QrCodeRef.current.clear();
      }

      const html5QrCode = new Html5Qrcode(scannerElement.id, { verbose: false });
      html5QrCodeRef.current = html5QrCode;

      const cameras = cameraDevices.length ? cameraDevices : await Html5Qrcode.getCameras().catch(() => []);
      if (cameras.length) {
        setCameraDevices(cameras);
        const backCamera = cameras.find(camera => /back|rear|environment/i.test(camera.label));
        if (!selectedCameraId) setSelectedCameraId((backCamera || cameras[0]).id);
      }

      const cameraConfig = selectedCameraId
        ? { deviceId: { exact: selectedCameraId } }
        : { facingMode: { ideal: 'environment' } };
      const fallbackConfig = { facingMode: 'environment' };
      const qrboxSize = (viewfinderWidth, viewfinderHeight) => {
        const minEdge = Math.min(viewfinderWidth, viewfinderHeight);
        const size = Math.max(220, Math.floor(minEdge * 0.72));
        return { width: size, height: size };
      };
      const scannerConfig = {
        fps: 12,
        qrbox: qrboxSize,
        aspectRatio: 1,
        disableFlip: false,
        experimentalFeatures: {
          useBarCodeDetectorIfSupported: true
        },
        videoConstraints: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 }
        }
      };
      
      try {
        await html5QrCode.start(
          cameraConfig,
          scannerConfig,
          (decodedText) => {
            // QR code scanned successfully
            handleQRScan(decodedText);
          },
          (errorMessage) => {
            // Ignore scanning errors (they're frequent while scanning)
            // Only log if it's a critical error
            if (errorMessage.includes('NotFoundException') || errorMessage.includes('NotAllowedError')) {
              console.warn('Camera scanning error:', errorMessage);
            }
          }
        );
        
        setScanning(true);
        setCameraNotice('');
      } catch (cameraErr) {
        // If back camera fails, try user-facing camera (front camera)
        if (
          cameraErr.name === 'OverconstrainedError' ||
          cameraErr.name === 'NotFoundError' ||
          cameraErr.message?.includes('Requested device not found')
        ) {
          try {
            await html5QrCode.start(
              fallbackConfig,
              scannerConfig,
              (decodedText) => {
                handleQRScan(decodedText);
              },
              (errorMessage) => {
                // Ignore scanning errors
              }
            );
            setScanning(true);
            setCameraNotice('');
          } catch (fallbackErr) {
            // Both cameras failed
            throw fallbackErr;
          }
        } else {
          throw cameraErr;
        }
      }
    } catch (err) {
      console.error('Camera error:', err);
      let errorMessage = 'Could not access camera. ';
      
      if (err.name === 'NotAllowedError' || err.message?.includes('permission')) {
        errorMessage += 'Please allow camera access in your browser settings and try again.';
      } else if (err.name === 'NotFoundError' || err.message?.includes('not found')) {
        errorMessage += 'No camera found on this device. Please use manual entry instead.';
      } else if (err.name === 'NotReadableError' || err.message?.includes('not readable')) {
        errorMessage += 'Camera is being used by another application. Please close other apps and try again.';
      } else if (err.name === 'OverconstrainedError') {
        errorMessage += 'Camera does not support the required settings. Please use manual entry instead.';
      } else {
        errorMessage += 'Please check your browser permissions or use manual entry instead.';
      }
      
      setError(errorMessage);
      setScanning(false);
      
      // Clean up if scanner was partially initialized
      if (html5QrCodeRef.current) {
        try {
          if (html5QrCodeRef.current.isScanning) {
            await html5QrCodeRef.current.stop();
          }
          await html5QrCodeRef.current.clear();
        } catch (cleanupErr) {
          console.error('Error cleaning up scanner:', cleanupErr);
        }
        html5QrCodeRef.current = null;
      }
    } finally {
      setStartingCamera(false);
    }
  };

  const stopScanning = async () => {
    try {
      if (html5QrCodeRef.current && html5QrCodeRef.current.isScanning) {
        await html5QrCodeRef.current.stop();
        await html5QrCodeRef.current.clear();
      }
      setScanning(false);
      setStartingCamera(false);
    } catch (err) {
      console.error('Error stopping scanner:', err);
      setScanning(false);
      setStartingCamera(false);
    }
  };

  const handleScanFromImage = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setError('');
    setResult(null);
    try {
      if (html5QrCodeRef.current?.isScanning) {
        await stopScanning();
      }
      const scannerId = fileScannerRef.current?.id || scannerRef.current?.id || 'qr-file-reader';
      const html5QrCode = html5QrCodeRef.current || new Html5Qrcode(scannerId, { verbose: false });
      html5QrCodeRef.current = html5QrCode;
      const decodedText = await html5QrCode.scanFile(file, true);
      await verifyQRCode(decodedText);
    } catch (err) {
      console.error('QR image scan error:', err);
      setError('Could not read a QR code from this image. Please take a clearer photo or use manual entry.');
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleQRScan = (qrData) => {
    // Stop scanning once QR is detected
    stopScanning();
    // Verify the QR code
    verifyQRCode(qrData);
  };

  const verifyQRCode = async (qrData, action = 'entry') => {
    setLoading(true);
    setError('');
    try {
      const response = await api.post('/requests/verify-qr', {
        qrData,
        action
      });
      
      if (response.data.success) {
        const nextResult = {
          ...response.data,
          request: response.data.request
            ? { ...response.data.request, qrData }
            : response.data.request
        };
        setResult(nextResult);
        setRegisterRevision(value => value + 1);
        loadInsideVisitors();
        stopScanning();
      } else {
        setError(response.data.message || 'Verification failed');
        setResult(null);
      }
    } catch (err) {
      if (err.response?.data?.code === 'LATE_RETURN_BLOCKED') setRegisterRevision(value => value + 1);
      setError(err.response?.data?.message || 'Error verifying QR code');
      setResult(null);
    } finally {
      setLoading(false);
    }
  };

  const handleManualVerify = async () => {
    if (!manualCode.trim()) {
      setError('Please enter QR code data');
      return;
    }
    await verifyQRCode(manualCode.trim());
  };

  const handleManualRequestId = async () => {
    if (!manualCode.trim()) {
      setError('Please enter request ID');
      return;
    }
    setLoading(true);
    setError('');
    try {
      // Don't specify type - backend will try both leave and visit automatically
      const requestId = manualCode.trim();
      const response = await api.get(`/requests/verify-qr/${requestId}`);
      
      if (response.data.success && response.data.request) {
        // Transform GET response to match POST verification response structure
        const transformedResult = {
          success: true,
          valid: true,
          message: 'Request found and verified',
          request: {
            requestId: response.data.request.requestId,
            type: response.data.request.type,
            student: response.data.request.student,
            parent: response.data.request.parent,
            qrData: null, // Not available from GET endpoint
            visitDetails: response.data.request.type === 'visit' ? {
              visitType: response.data.details.visitType,
              approvedDate: response.data.details.approvedDate,
              approvedStartTime: response.data.details.approvedStartTime,
              approvedEndTime: response.data.details.approvedEndTime,
              approvedVenue: response.data.details.approvedVenue,
              entryTime: response.data.request.qrPass?.entryTime,
              exitTime: response.data.request.qrPass?.exitTime
            } : null,
            leaveDetails: response.data.request.type === 'leave' ? {
              leaveType: response.data.details.leaveType,
              startDate: response.data.details.startDate,
              endDate: response.data.details.endDate,
              reason: response.data.details.reason
            } : null
          },
          manual: true
        };
        
        setResult(transformedResult);
      } else {
        setError(response.data.message || 'Request verification failed');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Request not found. Please check the request ID.');
    } finally {
      setLoading(false);
    }
  };

  const handleCheckoutVisitor = async (visitId) => {
    setLoading(true);
    setError('');
    try {
      await api.put(`/requests/gate/visit/${visitId}/checkout`);
      setRegisterRevision(value => value + 1);
      await loadInsideVisitors();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not check out visitor');
    } finally {
      setLoading(false);
    }
  };

  const reset = () => {
    setResult(null);
    setError('');
    setManualCode('');
    setShowManual(false);
  };

  return (
    <div className="family-workspace scanner-page">
      <div>
        <div id="qr-file-reader" ref={fileScannerRef} className="hidden" />
        <header className="family-heading">
          <div>
            <h1>{translateLabel("Gate scanner")}</h1>
            <p>{translateLabel("Verify leave and visit passes at the gate.")}</p>
          </div>
          <a href="#gate-register" className="btn btn-outline-secondary" onClick={() => setRegisterRevision(value => value + 1)}>
            <History size={17} />{" " + translateLabel("Gate register")}
          </a>
        </header>

        {cameraNotice && !error && (
          <div className="bg-amber-50 border-l-4 border-amber-400 text-amber-800 p-4 rounded-xl mb-6">
            {translateLabel(cameraNotice)}
          </div>
        )}

        {error && (
          <div className="bg-rose-100 border-l-4 border-rose-500 text-rose-800 p-4 rounded-xl mb-6">
            <div className="flex items-center justify-between mb-2">
              <span className="font-medium">{translateLabel(error)}</span>
              <button onClick={() => setError('')} aria-label={translateLabel("Dismiss error")}><X size={18} /></button>
            </div>
            {error.includes('camera') && (
              <div className="mt-2 text-sm">
                <p className="font-semibold mb-1">{translateLabel("Alternative options:")}</p>
                <ul className="list-disc list-inside space-y-1 text-rose-700">
                  <li>{translateLabel("Use") + " "}<strong>{translateLabel("Manual Entry")}</strong>{" " + translateLabel("button below to enter QR code data or request ID")}</li>
                  <li>{translateLabel("Use") + " "}<strong>{translateLabel("Scan from Photo")}</strong>{" " + translateLabel("if the parent can share or display a QR screenshot")}</li>
                  <li>{translateLabel("Check browser settings to allow camera access for this site")}</li>
                  <li>{translateLabel("On phones, camera scanning works only on HTTPS sites or localhost")}</li>
                </ul>
              </div>
            )}
          </div>
        )}

        {!result && !scanning && (
          <div className="family-panel scanner-block scanner-start">
            <div className="scanner-target">
              <ScanLine size={58} strokeWidth={1.35} />
              <h2>{translateLabel("Scan a QR pass")}</h2>
              <p>{translateLabel("Open the camera and hold the pass inside the frame.")}</p>
            </div>
            {cameraDevices.length > 1 && (
              <div className="mb-4">
                <label htmlFor="gate-camera" className="form-label">{translateLabel("Camera")}</label>
                <select
                  id="gate-camera" value={selectedCameraId}
                  onChange={(event) => setSelectedCameraId(event.target.value)}
                  className="form-select"
                >
                  {cameraDevices.map((camera, index) => (
                    <option key={camera.id} value={camera.id}>
                      {camera.label || translateLabel("Camera {0}", { 0: index + 1 })}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div className="scanner-actions">
              <button
                onClick={startScanning}
                disabled={startingCamera || loading}
                className="btn btn-primary"
              >
                <Camera size={18} /><span>{startingCamera ? translateLabel("Opening Camera...") : translateLabel("Start Camera Scanner")}</span>
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={loading}
                className="btn btn-outline-primary"
              >
                <Image size={18} /><span>{translateLabel("Scan from Photo")}</span>
              </button>
              <button
                onClick={() => setShowManual(!showManual)}
                className="btn btn-outline-secondary" aria-expanded={showManual}
              >
                <Keyboard size={18} /><span>{translateLabel("Manual Entry")}</span>
              </button>
            </div>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleScanFromImage}
              className="hidden"
            />

            {showManual && (
              <div className="scanner-manual">
                <label htmlFor="manual-gate-code" className="block text-sm font-semibold text-slate-700 mb-2">{translateLabel("QR data or request ID")}</label>
                <textarea
                  id="manual-gate-code"
                  autoCapitalize="characters"
                  spellCheck={false}
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  placeholder={translateLabel("Paste QR code data or enter request ID (e.g., LEAVE-2024-0001)")}
                  className="form-control mb-3"
                  rows="3"
                />
                <div className="flex flex-col sm:flex-row gap-2">
                  <button
                    onClick={handleManualVerify}
                    disabled={loading}
                    className="btn btn-primary flex-1"
                  >
                    {translateLabel("Verify QR Data")}
                  </button>
                  <button
                    onClick={handleManualRequestId}
                    disabled={loading}
                    className="btn btn-outline-primary flex-1"
                  >
                    {translateLabel("Lookup Request ID")}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {scanning && (
          <div className="family-panel scanner-block">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handleScanFromImage}
              className="hidden"
            />
            <div className="relative">
              <div
                id="qr-reader"
                ref={scannerRef}
                className="w-full rounded-xl bg-slate-900"
                style={{ minHeight: '300px' }}
              />
              <div className="absolute top-4 right-4 z-10">
                <button
                  onClick={stopScanning}
                  className="px-4 py-2 bg-rose-600 text-white rounded-lg font-semibold hover:bg-rose-700"
                >
                  {translateLabel("Stop Scanning")}
                </button>
              </div>
            </div>
            {startingCamera && (
              <div className="alert alert-info mt-3">
                {translateLabel("Opening camera permission. Choose Allow when the browser asks.")}
              </div>
            )}
            <div className="mt-4">
              <div className="flex flex-col sm:flex-row gap-3 mb-3">
                <button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loading}
                  className="flex-1 px-4 py-3 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 disabled:opacity-50"
                >
                  {translateLabel("Scan from Photo")}
                </button>
                <button
                  onClick={() => setShowManual(!showManual)}
                  className="flex-1 px-4 py-3 bg-slate-200 text-slate-800 rounded-lg font-semibold hover:bg-slate-300"
                >
                  {translateLabel("Manual Entry")}
                </button>
              </div>
              {showManual && (
                <>
                  <p className="text-sm text-slate-600 mb-2">{translateLabel("Or enter QR code manually:")}</p>
                  <input
                    type="text"
                    value={manualCode}
                    onChange={(e) => setManualCode(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && manualCode.trim()) {
                        handleQRScan(manualCode.trim());
                      }
                    }}
                    placeholder={translateLabel("Paste QR code data here and press Enter")}
                    className="form-control" aria-label={translateLabel("QR code data")}
                  />
                </>
              )}
            </div>
          </div>
        )}

        {result && (
          <div className="family-panel scanner-block">
            <div className="scanner-header">
              <h2 className="text-2xl font-bold text-slate-800">
                {result.valid ? <><CircleCheck size={20} />{" " + translateLabel("Verification successful")}</> : <><CircleX size={20} />{" " + translateLabel("Verification failed")}</>}
              </h2>
              <button
                onClick={reset}
                className="btn btn-outline-secondary"
              >
                {translateLabel("Scan Another")}
              </button>
            </div>

            {result.valid && result.request && (
              <div className="space-y-4">
                <div className={result.request.redAlert ? 'alert alert-danger' : 'bg-emerald-50 border-l-4 border-emerald-500 p-4 rounded-xl'}>
                  <p className="font-semibold mb-2">{translateLabel(result.message)}</p>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="font-medium text-slate-700">{translateLabel("Request ID:")}</p>
                      <p className="text-slate-800">{result.request.requestId}</p>
                    </div>
                    <div>
                      <p className="font-medium text-slate-700">{translateLabel("Type:")}</p>
                      <p className="text-slate-800 capitalize">{result.request.type}</p>
                    </div>
                    {result.request.student && (
                      <>
                        <div>
                          <p className="font-medium text-slate-700">{translateLabel("Student:")}</p>
                          <p className="text-slate-800">{result.request.student.name}</p>
                        </div>
                        <div>
                          <p className="font-medium text-slate-700">{translateLabel("Admission No:")}</p>
                          <p className="text-slate-800">{result.request.student.admissionNo}</p>
                        </div>
                      </>
                    )}
                    <div>
                      <p className="font-medium text-slate-700">{translateLabel("Parent:")}</p>
                      <p className="text-slate-800">{result.request.parent?.name || translateLabel("N/A")}</p>
                    </div>
                    <div>
                      <p className="font-medium text-slate-700">{translateLabel("Phone:")}</p>
                      <p className="text-slate-800">{result.request.parent?.phone || translateLabel("N/A")}</p>
                    </div>
                  </div>
                </div>

                {result.request.type === 'visit' && result.request.visitDetails && (
                  <div className="bg-slate-50 rounded-xl p-4">
                    <h3 className="font-semibold text-slate-800 mb-3">{translateLabel("Visit Details")}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="font-medium text-slate-600">{translateLabel("Date:")}</p>
                        <p className="text-slate-800">
                          {new Date(result.request.visitDetails.approvedDate).toLocaleDateString()}
                        </p>
                      </div>
                      <div>
                        <p className="font-medium text-slate-600">{translateLabel("Time:")}</p>
                        <p className="text-slate-800">
                          {result.request.visitDetails.approvedStartTime} - {result.request.visitDetails.approvedEndTime}
                        </p>
                      </div>
                      {result.request.visitDetails.approvedVenue && (
                        <div>
                          <p className="font-medium text-slate-600">{translateLabel("Venue:")}</p>
                          <p className="text-slate-800">{result.request.visitDetails.approvedVenue}</p>
                        </div>
                      )}
                      {result.request.visitDetails.entryTime && (
                        <div>
                          <p className="font-medium text-emerald-600">{translateLabel("Entry Time:")}</p>
                          <p className="text-emerald-800">
                            {new Date(result.request.visitDetails.entryTime).toLocaleString()}
                          </p>
                        </div>
                      )}
                      {result.request.visitDetails.exitTime && (
                        <div>
                          <p className="font-medium text-amber-600">{translateLabel("Exit Time:")}</p>
                          <p className="text-amber-800">
                            {new Date(result.request.visitDetails.exitTime).toLocaleString()}
                          </p>
                        </div>
                      )}
                    </div>
                    
                    {!result.request.visitDetails.exitTime && (
                      <div className="mt-4">
                        {!result.request.qrData && result.manual && (
                          <div className="mb-3 p-3 bg-amber-50 border-l-4 border-amber-500 text-amber-800 text-sm rounded">
                            <strong>{translateLabel("Note:")}</strong>{" " + translateLabel("To record entry/exit, please scan the actual QR code from the parent's phone, not just lookup by request ID.")}
                          </div>
                        )}
                        <div className="flex gap-3">
                          {!result.request.visitDetails.entryTime && (
                            <button
                              onClick={() => {
                                if (result.request.qrData) {
                                  verifyQRCode(result.request.qrData, 'entry');
                                } else {
                                  setError('Please scan the QR code to record entry. QR data is required for verification.');
                                }
                              }}
                              disabled={loading || !result.request.qrData}
                              className="flex-1 px-4 py-2 bg-emerald-600 text-white rounded-lg font-semibold hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {translateLabel("Record Entry")}
                            </button>
                          )}
                          {result.request.visitDetails.entryTime && (
                            <button
                              onClick={() => {
                                if (result.request.qrData) {
                                  verifyQRCode(result.request.qrData, 'exit');
                                } else {
                                  setError('Please scan the QR code to record exit. QR data is required for verification.');
                                }
                              }}
                              disabled={loading || !result.request.qrData}
                              className="flex-1 px-4 py-2 bg-amber-600 text-white rounded-lg font-semibold hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed"
                            >
                              {translateLabel("Record Exit")}
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {result.request.type === 'leave' && result.request.leaveDetails && (
                  <div className="bg-slate-50 rounded-xl p-4">
                    <h3 className="font-semibold text-slate-800 mb-3">{translateLabel("Leave Details")}</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="font-medium text-slate-600">{translateLabel("Leave Type:")}</p>
                        <p className="text-slate-800 capitalize">{result.request.leaveDetails.leaveType.replace('_', ' ')}</p>
                      </div>
                      <div>
                        <p className="font-medium text-slate-600">{translateLabel("Start Date:")}</p>
                        <p className="text-slate-800">
                          {new Date(result.request.leaveDetails.startDate).toLocaleDateString()}
                        </p>
                      </div>
                      <div>
                        <p className="font-medium text-slate-600">{translateLabel("End Date:")}</p>
                        <p className="text-slate-800">
                          {new Date(result.request.leaveDetails.endDate).toLocaleDateString()}
                        </p>
                      </div>
                      <div>
                        <p className="font-medium text-slate-600">{translateLabel("Reason:")}</p>
                        <p className="text-slate-800">{result.request.leaveDetails.reason}</p>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {loading && (
          <div className="family-empty" role="status">
            <div className="spinner-border spinner-border-sm"></div>
            <p className="mt-4 text-slate-600">{translateLabel("Verifying QR code...")}</p>
          </div>
        )}
        <section className="family-panel scanner-block">
          <div className="scanner-header">
            <h2><Users size={19} />{" " + translateLabel("Currently inside")}{!insideLoading && <span>{insideVisitors.length}</span>}</h2>
            <button onClick={loadInsideVisitors} disabled={insideLoading} className="btn btn-sm btn-outline-secondary">
              <RefreshCw size={15} />{" " + translateLabel("Refresh")}
            </button>
          </div>

          {insideLoading ? (
            <p className="text-slate-500">{translateLabel("Loading visitors...")}</p>
          ) : insideVisitors.length === 0 ? (
            <div className="family-empty">
              {translateLabel("No visitors are currently inside.")}
            </div>
          ) : (
            <div className="space-y-3">
              {insideVisitors.map(visitor => (
                <div key={visitor.id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                    <div>
                      <p className="font-bold text-slate-800">{visitor.parent?.name || translateLabel("Visitor")}</p>
                      <p className="text-sm text-slate-600">
                        {visitor.requestId}
                        {visitor.student?.name ? ` · ${visitor.student.name} (${visitor.student.admissionNo})` : ''}
                      </p>
                      <p className="text-xs text-slate-500 mt-1">
                        {translateLabel("Entry:") + " "}{visitor.entryTime ? new Date(visitor.entryTime).toLocaleString() : translateLabel("N/A")}
                        {visitor.approvedVenue ? translateLabel(" · Venue: {0}", { 0: visitor.approvedVenue }) : ''}
                      </p>
                      {visitor.type === 'leave' && (
                        <p className="family-status mt-2">
                          {visitor.gateStatus === 'child_exit_approved_waiting_scan'
                            ? translateLabel("Child exit approved. Waiting for QR scan.")
                            : translateLabel("Parent inside. Waiting for Admin/Principal approval.")}
                        </p>
                      )}
                    </div>
                    {visitor.type === 'leave' ? (
                      <span className="rounded-lg bg-slate-200 px-4 py-2 text-sm font-semibold text-slate-700">
                        {translateLabel("Scan Only")}
                      </span>
                    ) : (
                      <button
                        onClick={() => handleCheckoutVisitor(visitor.id)}
                        disabled={loading}
                        className="btn btn-warning"
                      >
                        {translateLabel("Check Out")}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
        <div id="gate-register" className="family-panel gate-disclosure">
          <GateRegister revision={registerRevision} />
        </div>
      </div>
    </div>
  );
};

export default SecurityQRScanner;
