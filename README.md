# NestJS → CloudWatch Logging on Kubernetes

A minimal Kubernetes setup that runs a NestJS app and ships its logs to AWS CloudWatch using a CloudWatch agent sidecar with log rotation.

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                      Pod                            │
│                                                     │
│  ┌─────────────┐   stdout+stderr                    │
│  │  NestJS app │ ──────────────► /var/log/app/      │
│  │  (port 3000)│   tee to file     app.log          │
│  └─────────────┘                   │                │
│                                    │ reads          │
│  ┌──────────────────┐              ▼                │
│  │ CloudWatch agent │◄─────────────────────         │
│  │   (sidecar)      │ ships to CloudWatch           │
│  └──────────────────┘                               │
│                                                     │
│  ┌───────────────┐                                  │
│  │   logrotate   │ rotates app.log hourly           │
│  │   (sidecar)   │ keeps 7 files, compresses old    │
│  └───────────────┘                                  │
└─────────────────────────────────────────────────────┘
```

## Project Structure

```
.
├── app/                        # NestJS application
│   ├── Dockerfile
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       └── main.ts             # Logger + /health + /error endpoints
├── charts/backend/             # Helm chart
│   ├── Chart.yaml
│   ├── values.yaml             # All config lives here
│   └── templates/
│       ├── deployment.yaml     # 3-container pod + init container
│       ├── configmap.yaml      # CW agent config + logrotate config
│       └── secret-aws.yaml     # AWS credentials secret
├── backend.tf                  # Terraform: namespace + helm_release
├── providers.tf                # Terraform: kubernetes + helm providers
└── variables.tf                # Terraform: AWS credential variables
```

## Prerequisites

- Docker
- kubectl + a running cluster (minikube, kind, or real cluster)
- Terraform >= 1.0
- Helm >= 3.0
- AWS account with CloudWatch Logs write permissions

---

## Local Testing (minikube / kind)

### 1. Start your local cluster

**minikube:**
```bash
minikube start
```

**kind:**
```bash
kind create cluster
```

---

### 2. Build the NestJS image

```bash
cd app
docker build -t backend:latest .
```

---

### 3. Load the image into your local cluster

**minikube:**
```bash
minikube image load backend:latest
```

**kind:**
```bash
kind load docker-image backend:latest
```

> `values.yaml` already has `pullPolicy: Never` so Kubernetes uses the local image without pulling from a registry.

---

### 4. Supply AWS credentials

Create `terraform.tfvars` in the project root (already gitignored):

```hcl
aws_access_key_id     = "AKIA..."
aws_secret_access_key = "abc123..."
```

---

### 5. Deploy with Terraform

```bash
cd ..   # back to project root
terraform init
terraform apply
```

Terraform will:
- Create the `dev` namespace
- Install the Helm chart with your AWS credentials injected as a Kubernetes Secret

---

### 6. Verify the pod is running

```bash
kubectl get pods -n dev
# NAME                               READY   STATUS    RESTARTS
# backend-backend-xxxxxxxxx-xxxxx    3/3     Running   0
```

All 3 containers (`app`, `cloudwatch-agent`, `logrotate`) should show `3/3 Running`.

---

### 7. Trigger some logs

```bash
# Forward the app port
kubectl port-forward -n dev deploy/backend-backend 3000:3000

# In a second terminal:
curl http://localhost:3000/health   # → logs "Health check called"
curl http://localhost:3000/error    # → logs "Simulated error hit" at ERROR level
```

The app also emits a heartbeat log every 10 seconds automatically.

---

### 8. Watch logs locally

```bash
# Live app logs
kubectl logs -n dev deploy/backend-backend -c app -f

# CloudWatch agent logs (confirm it is shipping)
kubectl logs -n dev deploy/backend-backend -c cloudwatch-agent -f

# logrotate sidecar logs
kubectl logs -n dev deploy/backend-backend -c logrotate -f
```

---

### 9. Verify in AWS CloudWatch

1. Open **AWS Console → CloudWatch → Log groups**
2. Find `/app/backend`
3. Open stream `backend`
4. You should see lines like:
   ```
   [Nest] LOG   [AppController] Health check called
   [Nest] LOG   [Bootstrap] Heartbeat — app is running
   [Nest] ERROR [AppController] Simulated error hit
   ```

---

## Production Deployment

### 1. Push image to Docker Hub (or ECR)

```bash
docker tag backend:latest <your-username>/backend:latest
docker push <your-username>/backend:latest
```

### 2. Update `charts/backend/values.yaml`

```yaml
image:
  repository: <your-username>/backend
  tag: latest
  pullPolicy: IfNotPresent
```

### 3. Deploy

```bash
terraform apply
```

---

## Configuration Reference (`values.yaml`)

| Key | Description | Default |
|-----|-------------|---------|
| `image.repository` | App Docker image | `backend` |
| `image.tag` | Image tag | `latest` |
| `image.pullPolicy` | `Never` for local, `IfNotPresent` for prod | `Never` |
| `aws.region` | AWS region for CloudWatch | `eu-wast-1` |
| `aws.accessKeyId` | AWS access key (use tfvars, not this file) | `""` |
| `aws.secretAccessKey` | AWS secret key (use tfvars, not this file) | `""` |
| `aws.logGroup` | CloudWatch log group name | `/app/backend` |
| `aws.logStream` | CloudWatch log stream name | `backend` |
| `logRotate.keepFiles` | Number of rotated log files to keep | `7` |

---

## Teardown

```bash
terraform destroy
```
