require("@nomicfoundation/hardhat-toolbox");
require("dotenv").config();

module.exports = {
  solidity: "0.8.27",
  networks: {
    sepolia: {
      url: "https://sepolia.infura.io/v3/ad082dee7a6a41f2b3da5feed41c2eea",
      accounts: ['99ab8479dbddc1d8e5436d03bf6f578b35b759f58a174d31d9cddd9cbe511712']
    }
  }
};