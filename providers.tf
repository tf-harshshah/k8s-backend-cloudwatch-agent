provider "kubernetes" {
  config_path = "~/.kube/config"
}

provider "helm" {
  kubernetes = {
    config_path = "~/.kube/config"
  }

  registries = [{
    url      = "oci://registry-1.docker.io"
    username = "test"
    password = "dckr_pat_35cwN*********"
  }]
}
