resource "helm_release" "backend" {
  name             = "backend"
  chart            = "./charts/backend"
  namespace        = "dev"
  cleanup_on_fail  = true
  create_namespace = true

  values = [
    file("./charts/backend/values.yaml")
  ]

  set_sensitive = [
    {
      name  = "aws.accessKeyId"
      value = var.aws_access_key_id
    },
    {
      name  = "aws.secretAccessKey"
      value = var.aws_secret_access_key
    }
  ]
}
