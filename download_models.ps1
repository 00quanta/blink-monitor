$baseUrl = "https://raw.githubusercontent.com/justadudewhohacks/face-api.js/master/weights"
$models = @(
    "tiny_face_detector_model-weights_manifest.json",
    "tiny_face_detector_model-shard1",
    "face_landmark_68_model-weights_manifest.json",
    "face_landmark_68_model-shard1",
    "face_recognition_model-weights_manifest.json",
    "face_recognition_model-shard1",
    "face_recognition_model-shard2"
)
$dest = "c:/Users/xiema/OneDrive/文档/gemini/blink-monitor/public/models"

foreach ($model in $models) {
    $url = "$baseUrl/$model"
    $output = "$dest/$model"
    Write-Host "Downloading $model..."
    Invoke-WebRequest -Uri $url -OutFile $output
}
Write-Host "Download complete."
